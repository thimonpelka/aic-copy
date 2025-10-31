from constructs import Construct
from aws_cdk import (
    Duration,
    Stack,
    aws_iam as iam,
    aws_sqs as sqs,
    aws_sns as sns,
    aws_sns_subscriptions as subs,
    aws_lambda,
    aws_cognito
)


class ELearningStack(Stack):

    # User/Cognito variables
    user_pool = None
    user_pool_client = None

    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        """
        Init function which sets up all necessary infrastructure for our stack

        Args:
            scope: cdk app
            construct_id: Name of Stack
            **kwargs: kwargs
        """
        super().__init__(scope, construct_id, **kwargs)

        aws_lambda.Function(
            self,
            "ListExercisesLambda",
            runtime=aws_lambda.Runtime.PYTHON_3_11,
            handler="handler.lambda_handler",
            code=aws_lambda.Code.from_asset("lambdas/list_exercises"),
            timeout=Duration.seconds(30)
        )

        # region TEMPORARY
        queue = sqs.Queue(
            self, "SampleAppQueue",
            visibility_timeout=Duration.seconds(300),
        )

        topic = sns.Topic(
            self, "SampleAppTopic"
        )

        topic.add_subscription(subs.SqsSubscription(queue))
        # endregion TEMPORARY

        self.setupCognito()

    def setupCognito(self):
        """
        Creates a Cognito User Pool and User Pool Client for authentication.
        """

        self.user_pool = aws_cognito.UserPool(
            self,
            "UserPool",
            user_pool_name="user-pool",
            self_sign_up_enabled=True,  # allow users to sign up
            sign_in_aliases=aws_cognito.SignInAliases(
                email=True),  # login with email
            auto_verify=aws_cognito.AutoVerifiedAttrs(
                email=True),  # verify email automatically
            password_policy=aws_cognito.PasswordPolicy(
                min_length=8,
                require_lowercase=True,
                require_uppercase=True,
                require_digits=True,
                require_symbols=False
            )
        )

        self.user_pool_client = aws_cognito.UserPoolClient(
            self,
            "UserPoolClient",
            user_pool=self.user_pool,
            generate_secret=False,
            auth_flows=aws_cognito.AuthFlow(
                admin_user_password=True,
                user_password=True,
                user_srp=True,
            )
        )
