import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as sqs from "aws-cdk-lib/aws-sqs";
import * as acm from "aws-cdk-lib/aws-certificatemanager"
import * as sns from "aws-cdk-lib/aws-sns";
import * as subscriptions from "aws-cdk-lib/aws-sns-subscriptions";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3deploy from "aws-cdk-lib/aws-s3-deployment";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";


interface ELearningStackProps extends cdk.StackProps {
    isLocal?: boolean;
    bucketName?: string;
}

export class ELearningStack extends cdk.Stack {
    private userPool: cognito.UserPool;
    private userPoolClient: cognito.UserPoolClient;
    private usersTable: dynamodb.Table;
    private exercisesTable: dynamodb.Table;
    private isLocal: boolean;
    private bucketName: string;

    private additionTopic: sns.Topic;
    private multiplicationTopic: sns.Topic;
    private derivativesTopic: sns.Topic;
    private additionEvaluationTopic: sns.Topic;
    private multiplicationEvaluationTopic: sns.Topic;
    private derivativesEvaluationTopic: sns.Topic;

    private additionQueue: sqs.Queue;
    private multiplicationQueue: sqs.Queue;
    private derivativesQueue: sqs.Queue;
    private additionEvaluationQueue: sqs.Queue;
    private multiplicationEvaluationQueue: sqs.Queue;
    private derivativesEvaluationQueue: sqs.Queue;

    private sharedLayer: lambda.LayerVersion;

    


    constructor(scope: Construct, id: string, props?: ELearningStackProps) {
        super(scope, id, props);

        this.sharedLayer = new lambda.LayerVersion(this, "sharedLayer", {
            code: lambda.Code.fromAsset("layers"),
            compatibleRuntimes: [ lambda.Runtime.PYTHON_3_11, ],
            description: "Shared libraries + dependencies",
        });

        this.isLocal = props?.isLocal || false;
        // Generate a simple, valid bucket name
        this.bucketName = props?.bucketName || "elearning-webui-bucket";

        this.setupSNS_SQS();
        this.setupDynamoDB();
        this.setupCognito();
        this.setupLambdas();
        this.setupWebUI();

        
    }

    /**
     * Creates the SNS-topics and corresponding SQS-queues, the queues are then subscribed to the topics.
     */
    private setupSNS_SQS(): void {
        this.additionTopic = new sns.Topic(this, "additionTopic");
        this.multiplicationTopic = new sns.Topic(this, "multiplicationTopic");
        this.derivativesTopic = new sns.Topic(this, "derivativesTopic")
        this.additionEvaluationTopic = new sns.Topic(this, "additionEvaluationTopic");
        this.multiplicationEvaluationTopic = new sns.Topic(this, "multiplicationEvaluationTopic");
        this.derivativesEvaluationTopic = new sns.Topic(this, "derivativesEvaluationTopic")

        this.additionQueue = new sqs.Queue(this, "additionQueue", {
            visibilityTimeout: cdk.Duration.seconds(300),
        });
        this.multiplicationQueue = new sqs.Queue(this, "multiplicationQueue", {
            visibilityTimeout: cdk.Duration.seconds(300),
        });
        this.derivativesQueue = new sqs.Queue(this, "derivativesQueue", {
            visibilityTimeout: cdk.Duration.seconds(300),
        });
        this.additionEvaluationQueue = new sqs.Queue(this, "additionEvaluationQueue", {
            visibilityTimeout: cdk.Duration.seconds(300),
        });
        this.multiplicationEvaluationQueue = new sqs.Queue(this, "multiplicationEvaluationQueue", {
            visibilityTimeout: cdk.Duration.seconds(300),
        });
        this.derivativesEvaluationQueue = new sqs.Queue(this, "derivativesEvaluationQueue", {
            visibilityTimeout: cdk.Duration.seconds(300),
        });

        this.additionTopic.addSubscription(new subscriptions.SqsSubscription(this.additionQueue));
        this.multiplicationTopic.addSubscription(new subscriptions.SqsSubscription(this.multiplicationQueue));
        this.derivativesTopic.addSubscription(new subscriptions.SqsSubscription(this.derivativesQueue));
        this.additionEvaluationTopic.addSubscription(new subscriptions.SqsSubscription(this.additionEvaluationQueue));
        this.multiplicationEvaluationTopic.addSubscription(new subscriptions.SqsSubscription(this.multiplicationEvaluationQueue));
        this.derivativesEvaluationTopic.addSubscription(new subscriptions.SqsSubscription(this.derivativesEvaluationQueue));

    }


    private setupDynamoDB(): void {
        // Users Table
        this.usersTable = new dynamodb.Table(this, "Users", {
            tableName: "Users",
            partitionKey: {
                name: "id",
                type: dynamodb.AttributeType.STRING,
            },
            billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
        });

        // Optional GSI for email lookup (Cognito-compatible)
        this.usersTable.addGlobalSecondaryIndex({
            indexName: "EmailIndex",
            partitionKey: {
                name: "email",
                type: dynamodb.AttributeType.STRING,
            },
            projectionType: dynamodb.ProjectionType.ALL,
        });

        // 🏋️‍♂️ Exercises Table
        this.exercisesTable = new dynamodb.Table(this, "Exercises", {
            tableName: "Exercises",
            partitionKey: {
                name: "userId",
                type: dynamodb.AttributeType.STRING,
            },
            sortKey: {
                name: "exerciseId",
                type: dynamodb.AttributeType.STRING,
            },
            stream: dynamodb.StreamViewType.NEW_IMAGE,
            billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
        });

        // ✅ Outputs for visibility
        new cdk.CfnOutput(this, "UsersTableName", {
            value: this.usersTable.tableName,
        });
        new cdk.CfnOutput(this, "ExercisesTableName", {
            value: this.exercisesTable.tableName,
        });
    }

    private setupWebUI(): void {
        // Create an S3 bucket to host the web UI
        const webUiBucket = new s3.Bucket(this, "WebUIBucket", {
            bucketName: this.bucketName,
            websiteIndexDocument: "index.html",
            websiteErrorDocument: "index.html",
            publicReadAccess: true,
            blockPublicAccess: new s3.BlockPublicAccess({
                blockPublicAcls: false,
                blockPublicPolicy: false,
                ignorePublicAcls: false,
                restrictPublicBuckets: false,
            }),
            removalPolicy: cdk.RemovalPolicy.DESTROY,
            autoDeleteObjects: true,
        });

        // Deploy local 'webui' folder to S3
        new s3deploy.BucketDeployment(this, "DeployWebUI", {
            sources: [s3deploy.Source.asset("./web_ui/elearning-frontend/dist/elearning-frontend/browser")],
            retainOnDelete: false,
            destinationBucket: webUiBucket,
        });

        new cdk.CfnOutput(this, "WebUIBucketURL", {
            value: webUiBucket.bucketWebsiteUrl,
            description: "URL for the web UI",
        });
    }

    private createLambda(name: string,
                         codePath: string,
                         environment?: { [key: string]: string }, ): lambda.Function {
        return new lambda.Function(this, name, {
                                         runtime: lambda.Runtime.PYTHON_3_11,
                                         handler: "handler.lambda_handler",
                                         code: lambda.Code.fromAsset(codePath),
                                         layers: [ this.sharedLayer ],
                                         timeout: cdk.Duration.seconds(30),
                                         environment: environment || {},
        });
    }

    private setupCognito(): void {
        // User Pool
        this.userPool = new cognito.UserPool(this, "UserPool", {
            userPoolName: "user-pool",
            selfSignUpEnabled: true,
            signInAliases: {
                email: true,
            },
            autoVerify: {
                email: true,
            },
            passwordPolicy: {
                minLength: 8,
                requireLowercase: true,
                requireUppercase: true,
                requireDigits: true,
                requireSymbols: false,
            },
            customAttributes: {
                display_username: new cognito.StringAttribute({ mutable: true })
            }
        });

        // User Pool Client
        this.userPoolClient = new cognito.UserPoolClient(this, "UserPoolClient", {
            userPool: this.userPool,
            generateSecret: false,
            authFlows: {
                adminUserPassword: true,
                userPassword: true,
                userSrp: true,
            },
        });

        // Optional: PostConfirmation Lambda to save new users in DynamoDB
        const postConfirmationLambda = this.createLambda(
            "SaveUserOnCognitoCreation",
            "lambdas/save_user_on_cognito_creation",
            {
                USERS_TABLE_NAME: this.usersTable.tableName,
            },
        );

        // Grant DynamoDB permissions to post-confirmation lambda
        this.usersTable.grantWriteData(postConfirmationLambda);

        this.userPool.addTrigger(
            cognito.UserPoolOperation.POST_CONFIRMATION,
            postConfirmationLambda,
        );
    }

    private setupLambdas(): void {
        // Create Lambdas with environment variables
        const listExercisesLambda = this.createLambda(
            "ListExercisesLambda",
            "lambdas/list_exercises",
            {
                EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
            },
        );
        
        const evaluationCoordinatorLambda = this.createLambda(
            "evaluationCoordinatorLambda",
            "lambdas/evaluation_coordinator",
            {
                ADDITION_TOPIC: this.additionEvaluationTopic.topicArn,
                MULTIPLICATION_TOPIC: this.multiplicationEvaluationTopic.topicArn,
                DERIVATIVES_TOPICE: this.derivativesEvaluationTopic.topicArn,
            }
        )


        const generateAdditionLambda = this.createLambda(
            "GenerateAdditionLambda",
            "lambdas/generate_addition",
            {
                EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
                USERS_TABLE_NAME: this.usersTable.tableName,
            },
        );

        const generateMultiplicationLambda = this.createLambda(
            "GenerateMultiplicationLambda",
            "lambdas/generate_multiplication",
            {
                EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
                USERS_TABLE_NAME: this.usersTable.tableName,
            },
        );

        const generateDerivativeLambda = this.createLambda(
            "GenerateDerivativeLambda",
            "lambdas/generate_derivative",
            {
                EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
                USERS_TABLE_NAME: this.usersTable.tableName,
            },
        );

        const userSignupLambda = this.createLambda(
            "UserSignupLambda",
            "lambdas/user_signup",
            {
                COGNITO_USER_POOL_ID: this.userPool.userPoolId,
                COGNITO_CLIENT_ID: this.userPoolClient.userPoolClientId,
            },
        );

        const userLoginLambda = this.createLambda(
            "UserLoginLambda",
            "lambdas/user_login",
            {
                COGNITO_USER_POOL_ID: this.userPool.userPoolId,
                COGNITO_CLIENT_ID: this.userPoolClient.userPoolClientId,
            },
        );
        const dbStreamLambda = this.createLambda(
            "DBStreamLambda",
            "lambdas/watcher",
            {
                EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
                USERS_TABLE_NAME: this.usersTable.tableName,
            },
        );

        // Grant DynamoDB permissions
        this.exercisesTable.grantReadData(listExercisesLambda);

        // Create API Gateway
        const api = new apigateway.RestApi(this, "ELearningApi", {
            restApiName: "E-Learning API",
            description: "API for the e-learning platform",
            defaultCorsPreflightOptions: {
                allowOrigins: ["*"],
                allowMethods: ["GET", "POST", "OPTIONS"],
                allowHeaders: ["Content-Type", "Authorization"],
                exposeHeaders: [
                    "Access-Control-Allow-Origin",
                    "Access-Control-Allow-Headers",
                    "Access-Control-Allow-Methods",
                ],
            },
        });

        const cert = new acm.Certificate(
            this,
            "DummyCertificate",
            {
                domainName: "elearning.localhost"
            }
        )

        const domainName = new apigateway.DomainName(this, "CustomDomain", {
            domainName: "elearning.localhost",
            certificate: cert,
            endpointType: apigateway.EndpointType.EDGE,
        });

        // Add resources
        const exercises = api.root.addResource("exercises");
        const submitExercise = api.root.addResource("submitExercise");
        const generateAddition = api.root.addResource("generate_addition");
        const generateMultiplication = api.root.addResource("generate_multiplication");
        const generateDerivative = api.root.addResource("generate_derivative");
        const auth = api.root.addResource("auth");
        const signup = auth.addResource("signup");
        const login = auth.addResource("login");

        // Commented out Cognito authorizer as in original Python code
        const authorizer = new apigateway.CognitoUserPoolsAuthorizer(
          this,
          'CognitoAuthorizer',
          {
            cognitoUserPools: [this.userPool],
          }
        );

        // Add methods
        exercises.addMethod(
            "GET",
            new apigateway.LambdaIntegration(listExercisesLambda),
            {
                authorizer: authorizer,
                authorizationType: apigateway.AuthorizationType.COGNITO,
            }
        );

        submitExercise.addMethod(
            "POST",
            new apigateway.LambdaIntegration(evaluationCoordinatorLambda),
            {
                authorizer: authorizer,
                authorizationType: apigateway.AuthorizationType.COGNITO,
            }
        );

        generateAddition.addMethod(
            "POST",
            new apigateway.LambdaIntegration(generateAdditionLambda),
            {
                authorizer: authorizer,
                authorizationType: apigateway.AuthorizationType.COGNITO,
            }
        );
        // authorizer: authorizer,
        // authorizationType: apigateway.AuthorizationType.COGNITO,

        generateMultiplication.addMethod(
            "POST",
            new apigateway.LambdaIntegration(generateMultiplicationLambda),
            {
                authorizer: authorizer,
                authorizationType: apigateway.AuthorizationType.COGNITO,
            }
        );
        // authorizer: authorizer,
        // authorizationType: apigateway.AuthorizationType.COGNITO,

        generateDerivative.addMethod(
            "POST",
            new apigateway.LambdaIntegration(generateDerivativeLambda),
            {
                authorizer: authorizer,
                authorizationType: apigateway.AuthorizationType.COGNITO,
            }
        );
        // authorizer: authorizer,
        // authorizationType: apigateway.AuthorizationType.COGNITO,

        signup.addMethod(
            "POST",
            new apigateway.LambdaIntegration(userSignupLambda),
        );

        login.addMethod("POST", new apigateway.LambdaIntegration(userLoginLambda));

        // Map API to custom domain
        domainName.addBasePathMapping(api);
        new cdk.CfnOutput(this, "API", {
            value: domainName.domainName,
        });

        // connect lambdas to be triggered by queues
        this.additionQueue.grantConsumeMessages(generateAdditionLambda)
        generateAdditionLambda.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(this.additionQueue))

        this.multiplicationQueue.grantConsumeMessages(generateMultiplicationLambda)
        generateMultiplicationLambda.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(this.multiplicationQueue))

        this.derivativesQueue.grantConsumeMessages(generateDerivativeLambda)
        generateDerivativeLambda.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(this.derivativesQueue))
        
        this.additionEvaluationQueue.grantConsumeMessages(generateAdditionLambda)
        generateAdditionLambda.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(this.additionEvaluationQueue))

        this.multiplicationEvaluationQueue.grantConsumeMessages(generateMultiplicationLambda)
        generateMultiplicationLambda.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(this.multiplicationEvaluationQueue))

        this.derivativesEvaluationQueue.grantConsumeMessages(generateDerivativeLambda)
        generateDerivativeLambda.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(this.derivativesEvaluationQueue))
    }
}
