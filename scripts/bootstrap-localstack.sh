#!/bin/bash

# Bootstrap CDK for LocalStack
export AWS_ACCESS_KEY_ID=test
export AWS_SECRET_ACCESS_KEY=test
export AWS_DEFAULT_REGION=eu-west-1

echo "Bootstrapping CDK for LocalStack..."

cdklocal bootstrap aws://000000000000/eu-west-1

echo "Bootstrap complete!"
