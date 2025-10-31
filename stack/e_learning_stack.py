from constructs import Construct
from aws_cdk import (
    Duration,
    Stack,
    aws_iam as iam,
    aws_sqs as sqs,
    aws_sns as sns,
    aws_sns_subscriptions as subs,
    aws_lambda
)


class ELearningStack(Stack):

    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        aws_lambda.Function(
            self,
            "ListExercisesLambda",
            runtime=aws_lambda.Runtime.PYTHON_3_11,
            handler="handler.lambda_handler",
            code=aws_lambda.Code.from_asset("lambdas/list_exercises")
        )

        queue = sqs.Queue(
            self, "SampleAppQueue",
            visibility_timeout=Duration.seconds(300),
        )

        topic = sns.Topic(
            self, "SampleAppTopic"
        )

        topic.add_subscription(subs.SqsSubscription(queue))
