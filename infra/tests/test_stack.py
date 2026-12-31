"""
스택 템플릿 단언 / Assertions on the synthesized stack template.

Docker와 AWS 없이 돈다: 웹 산출물은 임시 디렉터리로 바꾸고 VPC lookup은 CDK의 더미 값을 쓴다.
Runs without Docker or AWS: the web output is a temporary directory and the VPC lookup yields CDK's dummy values.
"""
import json
from pathlib import Path

import aws_cdk as cdk
import pytest
from aws_cdk.assertions import Match, Template

from stacks import stock_monitoring_stack as module

# AWS 문서의 예시 계정 / The example account from the AWS documentation
ENV = cdk.Environment(account="123456789012", region="ap-northeast-2")


@pytest.fixture(scope="module")
def template(tmp_path_factory: pytest.TempPathFactory) -> Template:
    assets = tmp_path_factory.mktemp("assets")
    (assets / "index-abc.js").write_text("export {}")
    app = cdk.App()
    stack = module.StockMonitoringStack(app, "Stack", env=ENV, web_assets=str(assets))
    return Template.from_stack(stack)


def _only(template: Template, kind: str) -> tuple[str, dict]:
    found = template.find_resources(kind)
    assert len(found) == 1, f"{kind}: {list(found)}"
    return next(iter(found.items()))


def _behaviour(template: Template) -> dict:
    config = _only(template, "AWS::CloudFront::Distribution")[1]["Properties"]["DistributionConfig"]
    return next(b for b in config["CacheBehaviors"] if b["PathPattern"] == "/assets/*")


def test_asset_bucket_is_private(template: Template) -> None:
    _, bucket = _only(template, "AWS::S3::Bucket")
    assert bucket["Properties"]["PublicAccessBlockConfiguration"] == {
        "BlockPublicAcls": True, "BlockPublicPolicy": True, "IgnorePublicAcls": True, "RestrictPublicBuckets": True,
    }
    statements = _only(template, "AWS::S3::BucketPolicy")[1]["Properties"]["PolicyDocument"]["Statement"]
    allowed = [s for s in statements if s["Effect"] == "Allow"]
    # 읽기는 이 배포판에만 허용한다 / Only this distribution may read
    assert [(s["Principal"], s["Action"]) for s in allowed] == [({"Service": "cloudfront.amazonaws.com"}, "s3:GetObject")]
    assert "AWS:SourceArn" in allowed[0]["Condition"]["StringEquals"]


def test_upload_keeps_the_files_of_earlier_versions(template: Template) -> None:
    template.has_resource_properties("Custom::CDKBucketDeployment", {
        "Prune": False,
        "DestinationBucketKeyPrefix": "assets",
        "SystemMetadata": {"cache-control": "public, max-age=31536000, immutable"},
    })


def test_files_are_uploaded_before_tasks_are_replaced(template: Template) -> None:
    upload, _ = _only(template, "Custom::CDKBucketDeployment")
    assert upload in _only(template, "AWS::ECS::Service")[1]["DependsOn"]


def test_assets_come_from_s3_and_fall_back_to_the_container(template: Template) -> None:
    config = _only(template, "AWS::CloudFront::Distribution")[1]["Properties"]["DistributionConfig"]
    groups = config["OriginGroups"]["Items"]
    assert len(groups) == 1 and _behaviour(template)["TargetOriginId"] == groups[0]["Id"]
    assert sorted(groups[0]["FailoverCriteria"]["StatusCodes"]["Items"]) == [403, 404, 500, 502, 503, 504]
    first, second = (member["OriginId"] for member in groups[0]["Members"]["Items"])
    by_id = {origin["Id"]: origin for origin in config["Origins"]}
    assert "S3OriginConfig" in by_id[first] and by_id[first]["OriginAccessControlId"]
    # 대체 오리진도 검증 헤더가 있어야 ALB가 받는다 / The ALB only accepts the fallback with the verification header
    headers = [h["HeaderName"] for h in by_id[second]["OriginCustomHeaders"]]
    assert "CustomOriginConfig" in by_id[second] and headers == [module.ORIGIN_VERIFY_HEADER]


def test_pages_and_api_still_go_to_the_container(template: Template) -> None:
    config = _only(template, "AWS::CloudFront::Distribution")[1]["Properties"]["DistributionConfig"]
    by_id = {origin["Id"]: origin for origin in config["Origins"]}
    default = config["DefaultCacheBehavior"]
    assert by_id[default["TargetOriginId"]]["CustomOriginConfig"]["OriginReadTimeout"] == 60
    assert "OriginRequestPolicyId" in default
    assert len(config["CacheBehaviors"]) == 1


def test_custom_domain_stays_in_the_template(template: Template) -> None:
    # 2026-12-27에 콘솔에서만 연결한 도메인이 배포로 지워졌다 / A console-only alias was erased by the 2026-12-27 deployment
    template.has_resource_properties("AWS::CloudFront::Distribution", {"DistributionConfig": {
        "Aliases": [module.CUSTOM_DOMAIN], "ViewerCertificate": {"AcmCertificateArn": Match.any_value()},
    }})


@pytest.mark.parametrize("kind", ["VPC", "Subnet", "NatGateway", "InternetGateway", "RouteTable", "EIP"])
def test_no_network_resource_is_created(template: Template, kind: str) -> None:
    template.resource_count_is(f"AWS::EC2::{kind}", 0)


def test_alb_accepts_only_the_cloudfront_prefix_list(template: Template) -> None:
    text = json.dumps(template.to_json())
    ingress = template.find_resources("AWS::EC2::SecurityGroupIngress", {"Properties": {"FromPort": 80}})
    assert [r["Properties"]["SourcePrefixListId"] for r in ingress.values()] == [module.CLOUDFRONT_PREFIX_LIST_ID]
    assert '"CidrIp": "0.0.0.0/0", "Description": "Allow from anyone on port 80"' not in text


def test_web_stage_name_matches_the_dockerfile() -> None:
    # 업로드와 이미지가 같은 빌드 스테이지를 쓴다 / The upload and the image share one build stage
    dockerfile = (Path(module.PROJECT_ROOT) / "Dockerfile").read_text()
    assert f"AS {module.WEB_STAGE}\n" in dockerfile
    assert f"--outDir {module.WEB_DIST}\n" in dockerfile


def test_a_wrong_upload_directory_stops_the_build(tmp_path: Path) -> None:
    # 대체 오리진이 경로 실수를 가리므로 배포 전에 멈춘다 / The fallback would hide a wrong path, so stop before deploying
    nested = tmp_path / "assets"
    nested.mkdir()
    (nested / "index-abc.js").write_text("export {}")
    with pytest.raises(ValueError, match="index-"):
        module.StockMonitoringStack(cdk.App(), "Stack", env=ENV, web_assets=str(tmp_path))
