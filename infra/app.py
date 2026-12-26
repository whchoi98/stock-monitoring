#!/usr/bin/env python3
"""
CDK 엔트리포인트 / CDK entry point.

계정/리전을 명시한다: `Vpc.from_lookup`은 환경이 고정된 스택에서만 동작한다. 계정은 CDK CLI가
자격 증명에서 채우는 `CDK_DEFAULT_ACCOUNT`이고, lookup 결과는 로컬 `cdk.context.json`(git 제외,
키에 계정 ID 포함)에 캐시된다.
The account/region are explicit: `Vpc.from_lookup` only works on an environment-bound
stack. The account is `CDK_DEFAULT_ACCOUNT`, which the CDK CLI fills from the credentials;
the lookup result is cached in the local, gitignored `cdk.context.json` (its keys hold the
account id).
"""
import os

import aws_cdk as cdk

from stacks.stock_monitoring_stack import StockMonitoringStack

app = cdk.App()
StockMonitoringStack(
    app,
    "StockMonitoringStack",
    env=cdk.Environment(account=os.environ["CDK_DEFAULT_ACCOUNT"], region="ap-northeast-2"),
)
app.synth()
