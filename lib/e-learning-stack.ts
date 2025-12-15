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
import * as iam from 'aws-cdk-lib/aws-iam';
import * as cr from 'aws-cdk-lib/custom-resources';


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
        if (this.isLocal) {
            console.log("Running against LocalStack");
        } else {
            console.log("Running against real AWS");
        }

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
                display_username: new cognito.StringAttribute({mutable: true})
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


    }

    private setupLambdas(): void {
        const saveUserLambda = this.createLambda(
            "SaveUserLambda",
            "lambdas/save_user_on_cognito_creation",
            {
                USERS_TABLE_NAME: this.usersTable.tableName,
                ADDITION_TOPIC_ARN: this.additionTopic.topicArn,
                MULTIPLICATION_TOPIC_ARN: this.multiplicationTopic.topicArn,
                DERIVATIVE_TOPIC_ARN: this.derivativesTopic.topicArn,

            },
        );

        // Grant DynamoDB permissions to post-confirmation lambda
        this.usersTable.grantWriteData(saveUserLambda);

        this.userPool.addTrigger(
            cognito.UserPoolOperation.POST_CONFIRMATION,
            saveUserLambda,
        );

        const getStatisticsLambda = this.createLambda(
            "GetStatisticsLambda",
            "lambdas/statistics",
            {
                ANSWERS_TABLE_NAME: this.exercisesTable.tableName,
            },
        );

        // Grant read permissions on the table
        this.exercisesTable.grantReadData(getStatisticsLambda);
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

        const evaluateAdditionLambda = this.createLambda(
            "EvaluateAdditionLambda",
            "lambdas/evaluate_addition",
            {
                EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
                USERS_TABLE_NAME: this.usersTable.tableName,
            }
        )

        const evaluateMultiplicationLambda = this.createLambda(
            "EvaluateMultiplicationLambda",
            "lambdas/evaluate_multiplication",
            {
                EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
                USERS_TABLE_NAME: this.usersTable.tableName,
            }
        )

        const evaluateDerivativeLambda = this.createLambda(
            "EvaluateDerivativeLambda",
            "lambdas/evaluate_derivative",
            {
                EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
                USERS_TABLE_NAME: this.usersTable.tableName,
            }
        )

        const userSignupLambda = this.createLambda(
            "UserSignupLambda",
            "lambdas/user_signup",
            {
                COGNITO_USER_POOL_ID: this.userPool.userPoolId,
                COGNITO_CLIENT_ID: this.userPoolClient.userPoolClientId,
                SAVE_USER_LAMBDA_NAME: saveUserLambda.functionName,
            },
        );
        saveUserLambda.grantInvoke(userSignupLambda);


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
                ADDITION_TOPIC_ARN: this.additionTopic.topicArn,
                MULTIPLICATION_TOPIC_ARN: this.multiplicationTopic.topicArn,
                DERIVATIVE_TOPIC_ARN: this.derivativesTopic.topicArn

            },
        );
        this.exercisesTable.grantReadData(dbStreamLambda);
        this.exercisesTable.grantStreamRead(dbStreamLambda);

        dbStreamLambda.addEventSource(
            new cdk.aws_lambda_event_sources.DynamoEventSource(this.exercisesTable, {
                startingPosition: lambda.StartingPosition.LATEST,
                batchSize: 5,
                bisectBatchOnError: true,
                retryAttempts: 2,
            })
        );

        const imageBucket = new s3.Bucket(this, "ImageBucket", {
            bucketName: "image-bucket",
            removalPolicy: cdk.RemovalPolicy.DESTROY,
            autoDeleteObjects: true,
        });

        const imageLambda = this.createLambda(
            "ImageLambda",
            "lambdas/image",
            {
                IMAGE_BUCKET: imageBucket.bucketName,
            }
        )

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
        const auth = api.root.addResource("auth");
        const signup = auth.addResource("signup");
        const login = auth.addResource("login");
        const statisticsResource = api.root.addResource("statistics");
        const image = api.root.addResource("image");

        // Commented out Cognito authorizer as in original Python code
        const authorizer = new apigateway.CognitoUserPoolsAuthorizer(
            this,
            'CognitoAuthorizer',
            {
                cognitoUserPools: [this.userPool],
            }
        );

        statisticsResource.addMethod("GET", new apigateway.LambdaIntegration(getStatisticsLambda), {
            authorizer: authorizer,
            authorizationType: apigateway.AuthorizationType.COGNITO,
        });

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

        signup.addMethod(
            "POST",
            new apigateway.LambdaIntegration(userSignupLambda),
        );

        login.addMethod("POST", new apigateway.LambdaIntegration(userLoginLambda));

        image.addMethod("POST", new apigateway.LambdaIntegration(imageLambda));
        image.addMethod("GET", new apigateway.LambdaIntegration(imageLambda));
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

        this.additionEvaluationQueue.grantConsumeMessages(evaluateAdditionLambda)
        evaluateAdditionLambda.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(this.additionEvaluationQueue))

        this.multiplicationEvaluationQueue.grantConsumeMessages(evaluateMultiplicationLambda)
        evaluateMultiplicationLambda.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(this.multiplicationEvaluationQueue))

        this.derivativesEvaluationQueue.grantConsumeMessages(evaluateDerivativeLambda)
        evaluateDerivativeLambda.addEventSource(new cdk.aws_lambda_event_sources.SqsEventSource(this.derivativesEvaluationQueue))

        const seedTestUserLambda = new lambda.Function(this, "TestUserGenerationLambda", {
            runtime: lambda.Runtime.PYTHON_3_11,
            handler: "handler.lambda_handler",
            code: lambda.Code.fromAsset("lambdas/test_user_generator"),
            environment: {
                USERS_TABLE_NAME: this.usersTable.tableName,
                USER_POOL_ID: this.userPool.userPoolId,
                IS_LOCAL: this.isLocal ? "true" : "false",
                LOCALSTACK_ENDPOINT: "http://host.docker.internal:4566", // or http://localhost:4566
            },
            timeout: cdk.Duration.seconds(30),
        });


        // Grant DynamoDB permissions
        this.usersTable.grantWriteData(seedTestUserLambda);

        // Grant Cognito permissions
        seedTestUserLambda.addToRolePolicy(new iam.PolicyStatement({
            actions: ["cognito-idp:AdminCreateUser", "cognito-idp:AdminSetUserPassword"],
            resources: ["*"],
        }));
        new cr.AwsCustomResource(this, 'TestUserGenerationCustomResource', {
            onCreate: {
                service: 'Lambda',
                action: 'invoke',
                parameters: {
                    FunctionName: seedTestUserLambda.functionName,
                    Payload: JSON.stringify({}),
                },
                physicalResourceId: cr.PhysicalResourceId.of('TestUserGenerationInvocation'),
            },
            policy: cr.AwsCustomResourcePolicy.fromStatements([
                new iam.PolicyStatement({
                    actions: ['lambda:InvokeFunction'],
                    resources: [seedTestUserLambda.functionArn],
                }),
            ]),
        });


    }
}
