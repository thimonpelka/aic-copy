#!/usr/bin/env python3

import aws_cdk as cdk

from stack.e_learning_stack import ELearningStack


app = cdk.App()
ELearningStack(app, "ELearningStack")

app.synth()
