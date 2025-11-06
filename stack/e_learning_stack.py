from constructs import Construct
from aws_cdk import (
    Duration,
    Stack,
    aws_iam as iam,
    aws_sqs as sqs,
    aws_sns as sns,
    aws_sns_subscriptions as subs,
    aws_lambda,
    aws_cognito,
    aws_s3,
    aws_s3_deployment,
    aws_apigateway,
    aws_dynamodb,
    CfnOutput
)


class ELearningStack(Stack):

    # User/Cognito variables
    user_pool = None
    user_pool_client = None

    def __init__(self, scope: Construct, construct_id: str, is_local: bool = False, **kwargs) -> None:
        """
        Init function which sets up all necessary infrastructure for our stack

        Args:
            scope: cdk app
            construct_id: Name of Stack
            **kwargs: kwargs
        """
        super().__init__(scope, construct_id, **kwargs)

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

        self.setupDynamoDB()
        self.setupLambdas()
        self.setupWebUI()
        self.setupCognito()

    def setupDynamoDB(self):
        users_table = aws_dynamodb.Table(
            self, "Users",
            table_name="Users",
            partition_key=aws_dynamodb.Attribute(
                name="id",
                type=aws_dynamodb.AttributeType.STRING
            ),
            billing_mode=aws_dynamodb.BillingMode.PAY_PER_REQUEST
        )

        # Optional GSI for email lookup (Cognito-compatible)
        users_table.add_global_secondary_index(
            index_name="EmailIndex",
            partition_key=aws_dynamodb.Attribute(
                name="email",
                type=aws_dynamodb.AttributeType.STRING
            ),
            projection_type=aws_dynamodb.ProjectionType.ALL
        )

        # 🏋️‍♂️ Exercises Table
        exercises_table = aws_dynamodb.Table(
            self, "Exercises",
            table_name="Exercises",
            partition_key=aws_dynamodb.Attribute(
                name="userId",
                type=aws_dynamodb.AttributeType.STRING
            ),
            sort_key=aws_dynamodb.Attribute(
                name="exerciseId",
                type=aws_dynamodb.AttributeType.STRING
            ),
            billing_mode=aws_dynamodb.BillingMode.PAY_PER_REQUEST
        )

        # ✅ Outputs for visibility
        from aws_cdk import CfnOutput
        CfnOutput(self, "UsersTableName", value=users_table.table_name)
        CfnOutput(self, "ExercisesTableName", value=exercises_table.table_name)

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

    def setupWebUI(self):

        # Create an S3 bucket to host the web UI
        web_ui_bucket = aws_s3.Bucket(
            self,
            "WebUIBucket",
            website_index_document="index.html",
            public_read_access=True,
            block_public_access=aws_s3.BlockPublicAccess(  # explicitly allow public access
                block_public_acls=False,
                block_public_policy=False,
                ignore_public_acls=False,
                restrict_public_buckets=False
            )
        )

        # Deploy local 'webui' folder to S3
        aws_s3_deployment.BucketDeployment(
            self,
            "DeployWebUI",
            sources=[aws_s3_deployment.Source.asset("./web_ui/")],
            retain_on_delete=False,
            destination_bucket=web_ui_bucket
        )

        CfnOutput(
            self,
            "WebUIBucketURL",
            value=web_ui_bucket.bucket_website_url,
            description="URL for the web UI"
        )

    def setupLambdas(self):
        list_exercises_lambda = aws_lambda.Function(
            self,
            "ListExercisesLambda",
            runtime=aws_lambda.Runtime.PYTHON_3_11,
            handler="handler.lambda_handler",
            code=aws_lambda.Code.from_asset("lambdas/list_exercises"),
            timeout=Duration.seconds(30)
        )

        api = aws_apigateway.LambdaRestApi(
            self,
            "ELearningApi",
            handler=list_exercises_lambda,
            proxy=False,
            rest_api_name="ELearning API",
            description="API for the e-leraning platform"
        )

        exercises = api.root.add_resource("exercises")
        exercises.add_method("GET")
