from constructs import Construct
from aws_cdk import (
    Duration,
    Stack,
    aws_certificatemanager,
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
    authorizer = None

    # DynamoDB tables
    users_table = None
    exercises_table = None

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
        self.setupCognito()
        self.setupLambdas()
        self.setupWebUI()

    def setupDynamoDB(self):
        self.users_table = aws_dynamodb.Table(
            self, "Users",
            table_name="Users",
            partition_key=aws_dynamodb.Attribute(
                name="id",
                type=aws_dynamodb.AttributeType.STRING
            ),
            billing_mode=aws_dynamodb.BillingMode.PAY_PER_REQUEST
        )

        # Optional GSI for email lookup (Cognito-compatible)
        self.users_table.add_global_secondary_index(
            index_name="EmailIndex",
            partition_key=aws_dynamodb.Attribute(
                name="email",
                type=aws_dynamodb.AttributeType.STRING
            ),
            projection_type=aws_dynamodb.ProjectionType.ALL
        )

        # 🏋️‍♂️ Exercises Table
        self.exercises_table = aws_dynamodb.Table(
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
        CfnOutput(self, "UsersTableName", value=self.users_table.table_name)
        CfnOutput(self, "ExercisesTableName",
                  value=self.exercises_table.table_name)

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

    def create_lambda(self, name: str, code_path: str, environment: dict = None):
        """Utility to avoid duplication"""
        lambda_fn = aws_lambda.Function(
            self,
            name,
            runtime=aws_lambda.Runtime.PYTHON_3_11,
            handler="handler.lambda_handler",
            code=aws_lambda.Code.from_asset(code_path),
            timeout=Duration.seconds(30),
            environment=environment or {}
        )
        return lambda_fn

    def setupCognito(self):
        """
        Creates a Cognito User Pool and User Pool Client for authentication.
        """
        # User Pool
        self.user_pool = aws_cognito.UserPool(
            self,
            "UserPool",
            user_pool_name="user-pool",
            self_sign_up_enabled=True,
            sign_in_aliases=aws_cognito.SignInAliases(email=True),
            auto_verify=aws_cognito.AutoVerifiedAttrs(email=True),
            password_policy=aws_cognito.PasswordPolicy(
                min_length=8,
                require_lowercase=True,
                require_uppercase=True,
                require_digits=True,
                require_symbols=False
            )
        )

        # User Pool Client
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

        # Optional: PostConfirmation Lambda to save new users in DynamoDB
        post_confirmation_lambda = self.create_lambda(
            "SaveUserOnCognitoCreation",
            "lambdas/save_user_on_cognito_creation",
            environment={
                "USERS_TABLE_NAME": self.users_table.table_name
            }
        )

        # Grant DynamoDB permissions to post-confirmation lambda
        self.users_table.grant_write_data(post_confirmation_lambda)

        self.user_pool.add_trigger(
            aws_cognito.UserPoolOperation.POST_CONFIRMATION,
            post_confirmation_lambda
        )
        #
        # # Outputs
        # CfnOutput(self, "UserPoolId", value=self.user_pool.user_pool_id)
        # CfnOutput(self, "UserPoolClientId",
        #           value=self.user_pool_client.user_pool_client_id)

    def setupLambdas(self):
        """
        Creates Lambda functions and API Gateway with Cognito authentication.
        """

        # Create Lambdas with environment variables
        list_exercises_lambda = self.create_lambda(
            "ListExercisesLambda",
            "lambdas/list_exercises",
            environment={
                "EXERCISES_TABLE_NAME": self.exercises_table.table_name
            }
        )

        generate_exercises_lambda = self.create_lambda(
            "GenerateExercisesLambda",
            "lambdas/generate_exercises",
            environment={
                "EXERCISES_TABLE_NAME": self.exercises_table.table_name,
                "USERS_TABLE_NAME": self.users_table.table_name
            }
        )

        user_signup_lambda = self.create_lambda(
            "UserSignupLambda",
            "lambdas/user_signup",
            environment={
                "COGNITO_USER_POOL_ID": self.user_pool.user_pool_id,
                "COGNITO_CLIENT_ID": self.user_pool_client.user_pool_client_id
            }
        )

        user_login_lambda = self.create_lambda(
            "UserLoginLambda",
            "lambdas/user_login",
            environment={
                "COGNITO_USER_POOL_ID": self.user_pool.user_pool_id,
                "COGNITO_CLIENT_ID": self.user_pool_client.user_pool_client_id
            }
        )

        # Grant DynamoDB permissions
        self.exercises_table.grant_read_data(list_exercises_lambda)
        self.exercises_table.grant_read_write_data(generate_exercises_lambda)
        self.users_table.grant_read_data(generate_exercises_lambda)

        # Create API Gateway
        api = aws_apigateway.RestApi(
            self,
            "ELearningApi",
            rest_api_name="E-Learning API",
            description="API for the e-learning platform",
            default_cors_preflight_options=aws_apigateway.CorsOptions(
                allow_origins=["*"],
                allow_methods=["GET", "POST", "OPTIONS"],
                allow_headers=["Content-Type", "Authorization"]
            )
        )

        assert (self.user_pool is not None)

        # Add /exercises (GET) - WITH AUTHORIZATION
        exercises = api.root.add_resource("exercises")

        # Add /generate_exercises (POST) - WITH AUTHORIZATION
        generate_exercises = api.root.add_resource("generate_exercises")

        auth = api.root.add_resource("auth")

        signup = auth.add_resource("signup")

        login = auth.add_resource("login")

        # Create Cognito authorizer AFTER resources but BEFORE methods
        # authorizer = aws_apigateway.CognitoUserPoolsAuthorizer(
        #     self,
        #     "CognitoAuthorizer",
        #     cognito_user_pools=[self.user_pool]
        # )

        # Now add methods with the authorizer
        exercises.add_method(
            "GET",
            aws_apigateway.LambdaIntegration(list_exercises_lambda),
            # authorizer=authorizer,
            # authorization_type=aws_apigateway.AuthorizationType.COGNITO
        )

        generate_exercises.add_method(
            "POST",
            aws_apigateway.LambdaIntegration(generate_exercises_lambda),
            # authorizer=authorizer,
            # authorization_type=aws_apigateway.AuthorizationType.COGNITO
        )

        signup.add_method(
            "POST",
            aws_apigateway.LambdaIntegration(user_signup_lambda),
        )

        login.add_method(
            "POST",
            aws_apigateway.LambdaIntegration(user_login_lambda),
        )
