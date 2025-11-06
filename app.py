#!/usr/bin/env python3

import aws_cdk as cdk
import os

from stack.e_learning_stack import ELearningStack

app = cdk.App()

is_local = app.node.try_get_context("local") == "true"

ELearningStack(
    app,
    "ELearningStack",
    env=cdk.Environment(
        account=os.getenv("CDK_DEFAULT_ACCOUNT", "000000000000"),
        region=os.getenv("CDK_DEFAULT_REGION", "eu-west-1"),
    ),
    is_local=is_local
)

app.synth()
