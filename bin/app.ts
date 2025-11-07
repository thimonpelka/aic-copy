#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import { ELearningStack } from "../lib/e-learning-stack";

const app = new cdk.App();

const isLocal = app.node.tryGetContext("local") === "true";

new ELearningStack(app, "ELearningStack", {
    env: {
        account: process.env.CDK_DEFAULT_ACCOUNT || "000000000000",
        region: process.env.CDK_DEFAULT_REGION || "eu-west-1",
    },
    isLocal: isLocal,
});

app.synth();
