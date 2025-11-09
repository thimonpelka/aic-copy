"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ELearningStack = void 0;
const cdk = __importStar(require("aws-cdk-lib"));
const sqs = __importStar(require("aws-cdk-lib/aws-sqs"));
const acm = __importStar(require("aws-cdk-lib/aws-certificatemanager"));
const sns = __importStar(require("aws-cdk-lib/aws-sns"));
const subscriptions = __importStar(require("aws-cdk-lib/aws-sns-subscriptions"));
const lambda = __importStar(require("aws-cdk-lib/aws-lambda"));
const cognito = __importStar(require("aws-cdk-lib/aws-cognito"));
const s3 = __importStar(require("aws-cdk-lib/aws-s3"));
const s3deploy = __importStar(require("aws-cdk-lib/aws-s3-deployment"));
const apigateway = __importStar(require("aws-cdk-lib/aws-apigateway"));
const dynamodb = __importStar(require("aws-cdk-lib/aws-dynamodb"));
class ELearningStack extends cdk.Stack {
    constructor(scope, id, props) {
        super(scope, id, props);
        this.isLocal = props?.isLocal || false;
        // Generate a simple, valid bucket name
        this.bucketName = props?.bucketName || "elearning-webui-bucket";
        // region TEMPORARY
        const queue = new sqs.Queue(this, "SampleAppQueue", {
            visibilityTimeout: cdk.Duration.seconds(300),
        });
        const topic = new sns.Topic(this, "SampleAppTopic");
        topic.addSubscription(new subscriptions.SqsSubscription(queue));
        // endregion TEMPORARY
        this.setupDynamoDB();
        this.setupCognito();
        this.setupLambdas();
        this.setupWebUI();
    }
    setupDynamoDB() {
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
    setupWebUI() {
        // Create an S3 bucket to host the web UI
        const webUiBucket = new s3.Bucket(this, "WebUIBucket", {
            bucketName: this.bucketName,
            websiteIndexDocument: "index.html",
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
            sources: [s3deploy.Source.asset("./web_ui/")],
            retainOnDelete: false,
            destinationBucket: webUiBucket,
        });
        new cdk.CfnOutput(this, "WebUIBucketURL", {
            value: webUiBucket.bucketWebsiteUrl,
            description: "URL for the web UI",
        });
    }
    createLambda(name, codePath, environment) {
        return new lambda.Function(this, name, {
            runtime: lambda.Runtime.PYTHON_3_11,
            handler: "handler.lambda_handler",
            code: lambda.Code.fromAsset(codePath),
            timeout: cdk.Duration.seconds(30),
            environment: environment || {},
        });
    }
    setupCognito() {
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
        const postConfirmationLambda = this.createLambda("SaveUserOnCognitoCreation", "lambdas/save_user_on_cognito_creation", {
            USERS_TABLE_NAME: this.usersTable.tableName,
        });
        // Grant DynamoDB permissions to post-confirmation lambda
        this.usersTable.grantWriteData(postConfirmationLambda);
        this.userPool.addTrigger(cognito.UserPoolOperation.POST_CONFIRMATION, postConfirmationLambda);
    }
    setupLambdas() {
        // Create Lambdas with environment variables
        const listExercisesLambda = this.createLambda("ListExercisesLambda", "lambdas/list_exercises", {
            EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
        });
        const generateAdditionLambda = this.createLambda("GenerateAdditionLambda", "lambdas/generate_addition", {
            // ToDo: probably not needed here (no access to DB/User-table in the lambda) --> will look into it tomorrow (JONAS)
            // Definitely need here ~ Thimon
            EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
            USERS_TABLE_NAME: this.usersTable.tableName,
        });
        const generateMultiplicationLambda = this.createLambda("GenerateMultiplicationLambda", "lambdas/generate_multiplication", {
            // ToDo: probably not needed here (no access to DB/User-table in the lambda) --> will look into it tomorrow (JONAS)
            // Definitely need here ~ Thimon
            EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
            USERS_TABLE_NAME: this.usersTable.tableName,
        });
        const generateDerivativeLambda = this.createLambda("GenerateDerivativeLambda", "lambdas/generate_derivative", {
            // ToDo: probably not needed here (no access to DB/User-table in the lambda) --> will look into it tomorrow (JONAS)
            // Definitely need here ~ Thimon
            EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
            USERS_TABLE_NAME: this.usersTable.tableName,
        });
        const generateExercisesLambda = this.createLambda("GenerateExercisesLambda", "lambdas/generate_exercises", {
            EXERCISES_TABLE_NAME: this.exercisesTable.tableName,
            USERS_TABLE_NAME: this.usersTable.tableName,
        });
        const userSignupLambda = this.createLambda("UserSignupLambda", "lambdas/user_signup", {
            COGNITO_USER_POOL_ID: this.userPool.userPoolId,
            COGNITO_CLIENT_ID: this.userPoolClient.userPoolClientId,
        });
        const userLoginLambda = this.createLambda("UserLoginLambda", "lambdas/user_login", {
            COGNITO_USER_POOL_ID: this.userPool.userPoolId,
            COGNITO_CLIENT_ID: this.userPoolClient.userPoolClientId,
        });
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
            },
        });
        const cert = new acm.Certificate(this, "DummyCertificate", {
            domainName: "elearning.localhost"
        });
        const domainName = new apigateway.DomainName(this, "CustomDomain", {
            domainName: "elearning.localhost",
            certificate: cert,
            endpointType: apigateway.EndpointType.EDGE,
        });
        // Add resources
        const exercises = api.root.addResource("exercises");
        const generateAddition = api.root.addResource("generate_addition");
        const generateMultiplication = api.root.addResource("generate_multiplication");
        const generateDerivative = api.root.addResource("generate_derivative");
        const generateExercises = api.root.addResource("generate_exercises");
        const auth = api.root.addResource("auth");
        const signup = auth.addResource("signup");
        const login = auth.addResource("login");
        // Commented out Cognito authorizer as in original Python code
        // const authorizer = new apigateway.CognitoUserPoolsAuthorizer(
        //   this,
        //   'CognitoAuthorizer',
        //   {
        //     cognitoUserPools: [this.userPool],
        //   }
        // );
        // Add methods
        exercises.addMethod("GET", new apigateway.LambdaIntegration(listExercisesLambda));
        // authorizer: authorizer,
        // authorizationType: apigateway.AuthorizationType.COGNITO,
        generateAddition.addMethod("POST", new apigateway.LambdaIntegration(generateAdditionLambda));
        // authorizer: authorizer,
        // authorizationType: apigateway.AuthorizationType.COGNITO,
        generateMultiplication.addMethod("POST", new apigateway.LambdaIntegration(generateMultiplicationLambda));
        // authorizer: authorizer,
        // authorizationType: apigateway.AuthorizationType.COGNITO,
        generateDerivative.addMethod("GET", new apigateway.LambdaIntegration(generateDerivativeLambda));
        // authorizer: authorizer,
        // authorizationType: apigateway.AuthorizationType.COGNITO,
        generateExercises.addMethod("POST", new apigateway.LambdaIntegration(generateExercisesLambda));
        signup.addMethod("POST", new apigateway.LambdaIntegration(userSignupLambda));
        login.addMethod("POST", new apigateway.LambdaIntegration(userLoginLambda));
        // Map API to custom domain
        domainName.addBasePathMapping(api);
        new cdk.CfnOutput(this, "API", {
            value: domainName.domainName,
        });
    }
}
exports.ELearningStack = ELearningStack;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZS1sZWFybmluZy1zdGFjay5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uLy4uL2xpYi9lLWxlYXJuaW5nLXN0YWNrLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUEsaURBQW1DO0FBRW5DLHlEQUEyQztBQUMzQyx3RUFBeUQ7QUFDekQseURBQTJDO0FBQzNDLGlGQUFtRTtBQUNuRSwrREFBaUQ7QUFDakQsaUVBQW1EO0FBQ25ELHVEQUF5QztBQUN6Qyx3RUFBMEQ7QUFDMUQsdUVBQXlEO0FBQ3pELG1FQUFxRDtBQU9yRCxNQUFhLGNBQWUsU0FBUSxHQUFHLENBQUMsS0FBSztJQVF6QyxZQUFZLEtBQWdCLEVBQUUsRUFBVSxFQUFFLEtBQTJCO1FBQ2pFLEtBQUssQ0FBQyxLQUFLLEVBQUUsRUFBRSxFQUFFLEtBQUssQ0FBQyxDQUFDO1FBRXhCLElBQUksQ0FBQyxPQUFPLEdBQUcsS0FBSyxFQUFFLE9BQU8sSUFBSSxLQUFLLENBQUM7UUFDdkMsdUNBQXVDO1FBQ3ZDLElBQUksQ0FBQyxVQUFVLEdBQUcsS0FBSyxFQUFFLFVBQVUsSUFBSSx3QkFBd0IsQ0FBQztRQUVoRSxtQkFBbUI7UUFDbkIsTUFBTSxLQUFLLEdBQUcsSUFBSSxHQUFHLENBQUMsS0FBSyxDQUFDLElBQUksRUFBRSxnQkFBZ0IsRUFBRTtZQUNoRCxpQkFBaUIsRUFBRSxHQUFHLENBQUMsUUFBUSxDQUFDLE9BQU8sQ0FBQyxHQUFHLENBQUM7U0FDL0MsQ0FBQyxDQUFDO1FBRUgsTUFBTSxLQUFLLEdBQUcsSUFBSSxHQUFHLENBQUMsS0FBSyxDQUFDLElBQUksRUFBRSxnQkFBZ0IsQ0FBQyxDQUFDO1FBRXBELEtBQUssQ0FBQyxlQUFlLENBQUMsSUFBSSxhQUFhLENBQUMsZUFBZSxDQUFDLEtBQUssQ0FBQyxDQUFDLENBQUM7UUFDaEUsc0JBQXNCO1FBRXRCLElBQUksQ0FBQyxhQUFhLEVBQUUsQ0FBQztRQUNyQixJQUFJLENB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QUFDLENBQUMsQ0FBQztRQUUzRSwyQkFBMkI7UUFDM0IsVUFBVSxDQUFDLGtCQUFrQixDQUFDLEdBQUcsQ0FBQyxDQUFDO1FBQ25DLElBQUksR0FBRyxDQUFDLFNBQVMsQ0FBQyxJQUFJLEVBQUUsS0FBSyxFQUFFO1lBQzNCLEtBQUssRUFBRSxVQUFVLENBQUMsVUFBVTtTQUMvQixDQUFDLENBQUM7SUFDUCxDQUFDO0NBQ0o7QUE3VUQsd0NBNlVDIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0ICogYXMgY2RrIGZyb20gXCJhd3MtY2RrLWxpYlwiO1xyXG5pbXBvcnQgeyBDb25zdHJ1Y3QgfSBmcm9tIFwiY29uc3RydWN0c1wiO1xyXG5pbXBvcnQgKiBhcyBzcXMgZnJvbSBcImF3cy1jZGstbGliL2F3cy1zcXNcIjtcclxuaW1wb3J0ICogYXMgYWNtIGZyb20gXCJhd3MtY2RrLWxpYi9hd3MtY2VydGlmaWNhdGVtYW5hZ2VyXCJcclxuaW1wb3J0ICogYXMgc25zIGZyb20gXCJhd3MtY2RrLWxpYi9hd3Mtc25zXCI7XHJcbmltcG9ydCAqIGFzIHN1YnNjcmlwdGlvbnMgZnJvbSBcImF3cy1jZGstbGliL2F3cy1zbnMtc3Vic2NyaXB0aW9uc1wiO1xyXG5pbXBvcnQgKiBhcyBsYW1iZGEgZnJvbSBcImF3cy1jZGstbGliL2F3cy1sYW1iZGFcIjtcclxuaW1wb3J0ICogYXMgY29nbml0byBmcm9tIFwiYXdzLWNkay1saWIvYXdzLWNvZ25pdG9cIjtcclxuaW1wb3J0ICogYXMgczMgZnJvbSBcImF3cy1jZGstbGliL2F3cy1zM1wiO1xyXG5pbXBvcnQgKiBhcyBzM2RlcGxveSBmcm9tIFwiYXdzLWNkay1saWIvYXdzLXMzLWRlcGxveW1lbnRcIjtcclxuaW1wb3J0ICogYXMgYXBpZ2F0ZXdheSBmcm9tIFwiYXdzLWNkay1saWIvYXdzLWFwaWdhdGV3YXlcIjtcclxuaW1wb3J0ICogYXMgZHluYW1vZGIgZnJvbSBcImF3cy1jZGstbGliL2F3cy1keW5hbW9kYlwiO1xyXG5cclxuaW50ZXJmYWNlIEVMZWFybmluZ1N0YWNrUHJvcHMgZXh0ZW5kcyBjZGsuU3RhY2tQcm9wcyB7XHJcbiAgICBpc0xvY2FsPzogYm9vbGVhbjtcclxuICAgIGJ1Y2tldE5hbWU/OiBzdHJpbmc7XHJcbn1cclxuXHJcbmV4cG9ydCBjbGFzcyBFTGVhcm5pbmdTdGFjayBleHRlbmRzIGNkay5TdGFjayB7XHJcbiAgICBwcml2YXRlIHVzZXJQb29sOiBjb2duaXRvLlVzZXJQb29sO1xyXG4gICAgcHJpdmF0ZSB1c2VyUG9vbENsaWVudDogY29nbml0by5Vc2VyUG9vbENsaWVudDtcclxuICAgIHByaXZhdGUgdXNlcnNUYWJsZTogZHluYW1vZGIuVGFibGU7XHJcbiAgICBwcml2YXRlIGV4ZXJjaXNlc1RhYmxlOiBkeW5hbW9kYi5UYWJsZTtcclxuICAgIHByaXZhdGUgaXNMb2NhbDogYm9vbGVhbjtcclxuICAgIHByaXZhdGUgYnVja2V0TmFtZTogc3RyaW5nO1xyXG5cclxuICAgIGNvbnN0cnVjdG9yKHNjb3BlOiBDb25zdHJ1Y3QsIGlkOiBzdHJpbmcsIHByb3BzPzogRUxlYXJuaW5nU3RhY2tQcm9wcykge1xyXG4gICAgICAgIHN1cGVyKHNjb3BlLCBpZCwgcHJvcHMpO1xyXG5cclxuICAgICAgICB0aGlzLmlzTG9jYWwgPSBwcm9wcz8uaXNMb2NhbCB8fCBmYWxzZTtcclxuICAgICAgICAvLyBHZW5lcmF0ZSBhIHNpbXBsZSwgdmFsaWQgYnVja2V0IG5hbWVcclxuICAgICAgICB0aGlzLmJ1Y2tldE5hbWUgPSBwcm9wcz8uYnVja2V0TmFtZSB8fCBcImVsZWFybmluZy13ZWJ1aS1idWNrZXRcIjtcclxuXHJcbiAgICAgICAgLy8gcmVnaW9uIFRFTVBPUkFSWVxyXG4gICAgICAgIGNvbnN0IHF1ZXVlID0gbmV3IHNxcy5RdWV1ZSh0aGlzLCBcIlNhbXBsZUFwcFF1ZXVlXCIsIHtcclxuICAgICAgICAgICAgdmlzaWJpbGl0eVRpbWVvdXQ6IGNkay5EdXJhdGlvbi5zZWNvbmRzKDMwMCksXHJcbiAgICAgICAgfSk7XHJcblxyXG4gICAgICAgIGNvbnN0IHRvcGljID0gbmV3IHNucy5Ub3BpYyh0aGlzLCBcIlNhbXBsZUFwcFRvcGljXCIpO1xyXG5cclxuICAgICAgICB0b3BpYy5hZGRTdWJzY3JpcHRpb24obmV3IHN1YnNjcmlwdGlvbnMuU3FzU3Vic2NyaXB0aW9uKHF1ZXVlKSk7XHJcbiAgICAgICAgLy8gZW5kcmVnaW9uIFRFTVBPUkFSWVxyXG5cclxuICAgICAgICB0aGlzLnNldHVwRHluYW1vREIoKTtcclxuICAgICAgICB0aGlzLnNldHVwQ29nbml0bygpO1xyXG4gICAgICAgIHRoaXMuc2V0dXBMYW1iZGFzKCk7XHJcbiAgICAgICAgdGhpcy5zZXR1cFdlYlVJKCk7XHJcbiAgICB9XHJcblxyXG4gICAgcHJpdmF0ZSBzZXR1cER5bmFtb0RCKCk6IHZvaWQge1xyXG4gICAgICAgIC8vIFVzZXJzIFRhYmxlXHJcbiAgICAgICAgdGhpcy51c2Vyc1RhYmxlID0gbmV3IGR5bmFtb2RiLlRhYmxlKHRoaXMsIFwiVXNlcnNcIiwge1xyXG4gICAgICAgICAgICB0YWJsZU5hbWU6IFwiVXNlcnNcIixcclxuICAgICAgICAgICAgcGFydGl0aW9uS2V5OiB7XHJcbiAgICAgICAgICAgICAgICBuYW1lOiBcImlkXCIsXHJcbiAgICAgICAgICAgICAgICB0eXBlOiBkeW5hbW9kYi5BdHRyaWJ1dGVUeXBlLlNUUklORyxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICAgICAgYmlsbGluZ01vZGU6IGR5bmFtb2RiLkJpbGxpbmdNb2RlLlBBWV9QRVJfUkVRVUVTVCxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgLy8gT3B0aW9uYWwgR1NJIGZvciBlbWFpbCBsb29rdXAgKENvZ25pdG8tY29tcGF0aWJsZSlcclxuICAgICAgICB0aGlzLnVzZXJzVGFibGUuYWRkR2xvYmFsU2Vjb25kYXJ5SW5kZXgoe1xyXG4gICAgICAgICAgICBpbmRleE5hbWU6IFwiRW1haWxJbmRleFwiLFxyXG4gICAgICAgICAgICBwYXJ0aXRpb25LZXk6IHtcclxuICAgICAgICAgICAgICAgIG5hbWU6IFwiZW1haWxcIixcclxuICAgICAgICAgICAgICAgIHR5cGU6IGR5bmFtb2RiLkF0dHJpYnV0ZVR5cGUuU1RSSU5HLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBwcm9qZWN0aW9uVHlwZTogZHluYW1vZGIuUHJvamVjdGlvblR5cGUuQUxMLFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICAvLyDwn4+L77iP4oCN4pmC77iPIEV4ZXJjaXNlcyBUYWJsZVxyXG4gICAgICAgIHRoaXMuZXhlcmNpc2VzVGFibGUgPSBuZXcgZHluYW1vZGIuVGFibGUodGhpcywgXCJFeGVyY2lzZXNcIiwge1xyXG4gICAgICAgICAgICB0YWJsZU5hbWU6IFwiRXhlcmNpc2VzXCIsXHJcbiAgICAgICAgICAgIHBhcnRpdGlvbktleToge1xyXG4gICAgICAgICAgICAgICAgbmFtZTogXCJ1c2VySWRcIixcclxuICAgICAgICAgICAgICAgIHR5cGU6IGR5bmFtb2RiLkF0dHJpYnV0ZVR5cGUuU1RSSU5HLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBzb3J0S2V5OiB7XHJcbiAgICAgICAgICAgICAgICBuYW1lOiBcImV4ZXJjaXNlSWRcIixcclxuICAgICAgICAgICAgICAgIHR5cGU6IGR5bmFtb2RiLkF0dHJpYnV0ZVR5cGUuU1RSSU5HLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBiaWxsaW5nTW9kZTogZHluYW1vZGIuQmlsbGluZ01vZGUuUEFZX1BFUl9SRVFVRVNULFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICAvLyDinIUgT3V0cHV0cyBmb3IgdmlzaWJpbGl0eVxyXG4gICAgICAgIG5ldyBjZGsuQ2ZuT3V0cHV0KHRoaXMsIFwiVXNlcnNUYWJsZU5hbWVcIiwge1xyXG4gICAgICAgICAgICB2YWx1ZTogdGhpcy51c2Vyc1RhYmxlLnRhYmxlTmFtZSxcclxuICAgICAgICB9KTtcclxuICAgICAgICBuZXcgY2RrLkNmbk91dHB1dCh0aGlzLCBcIkV4ZXJjaXNlc1RhYmxlTmFtZVwiLCB7XHJcbiAgICAgICAgICAgIHZhbHVlOiB0aGlzLmV4ZXJjaXNlc1RhYmxlLnRhYmxlTmFtZSxcclxuICAgICAgICB9KTtcclxuICAgIH1cclxuXHJcbiAgICBwcml2YXRlIHNldHVwV2ViVUkoKTogdm9pZCB7XHJcbiAgICAgICAgLy8gQ3JlYXRlIGFuIFMzIGJ1Y2tldCB0byBob3N0IHRoZSB3ZWIgVUlcclxuICAgICAgICBjb25zdCB3ZWJVaUJ1Y2tldCA9IG5ldyBzMy5CdWNrZXQodGhpcywgXCJXZWJVSUJ1Y2tldFwiLCB7XHJcbiAgICAgICAgICAgIGJ1Y2tldE5hbWU6IHRoaXMuYnVja2V0TmFtZSxcclxuICAgICAgICAgICAgd2Vic2l0ZUluZGV4RG9jdW1lbnQ6IFwiaW5kZXguaHRtbFwiLFxyXG4gICAgICAgICAgICBwdWJsaWNSZWFkQWNjZXNzOiB0cnVlLFxyXG4gICAgICAgICAgICBibG9ja1B1YmxpY0FjY2VzczogbmV3IHMzLkJsb2NrUHVibGljQWNjZXNzKHtcclxuICAgICAgICAgICAgICAgIGJsb2NrUHVibGljQWNsczogZmFsc2UsXHJcbiAgICAgICAgICAgICAgICBibG9ja1B1YmxpY1BvbGljeTogZmFsc2UsXHJcbiAgICAgICAgICAgICAgICBpZ25vcmVQdWJsaWNBY2xzOiBmYWxzZSxcclxuICAgICAgICAgICAgICAgIHJlc3RyaWN0UHVibGljQnVja2V0czogZmFsc2UsXHJcbiAgICAgICAgICAgIH0pLFxyXG4gICAgICAgICAgICByZW1vdmFsUG9saWN5OiBjZGsuUmVtb3ZhbFBvbGljeS5ERVNUUk9ZLFxyXG4gICAgICAgICAgICBhdXRvRGVsZXRlT2JqZWN0czogdHJ1ZSxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgLy8gRGVwbG95IGxvY2FsICd3ZWJ1aScgZm9sZGVyIHRvIFMzXHJcbiAgICAgICAgbmV3IHMzZGVwbG95LkJ1Y2tldERlcGxveW1lbnQodGhpcywgXCJEZXBsb3lXZWJVSVwiLCB7XHJcbiAgICAgICAgICAgIHNvdXJjZXM6IFtzM2RlcGxveS5Tb3VyY2UuYXNzZXQoXCIuL3dlYl91aS9cIildLFxyXG4gICAgICAgICAgICByZXRhaW5PbkRlbGV0ZTogZmFsc2UsXHJcbiAgICAgICAgICAgIGRlc3RpbmF0aW9uQnVja2V0OiB3ZWJVaUJ1Y2tldCxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgbmV3IGNkay5DZm5PdXRwdXQodGhpcywgXCJXZWJVSUJ1Y2tldFVSTFwiLCB7XHJcbiAgICAgICAgICAgIHZhbHVlOiB3ZWJVaUJ1Y2tldC5idWNrZXRXZWJzaXRlVXJsLFxyXG4gICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJVUkwgZm9yIHRoZSB3ZWIgVUlcIixcclxuICAgICAgICB9KTtcclxuICAgIH1cclxuXHJcbiAgICBwcml2YXRlIGNyZWF0ZUxhbWJkYShcclxuICAgICAgICBuYW1lOiBzdHJpbmcsXHJcbiAgICAgICAgY29kZVBhdGg6IHN0cmluZyxcclxuICAgICAgICBlbnZpcm9ubWVudD86IHsgW2tleTogc3RyaW5nXTogc3RyaW5nIH0sXHJcbiAgICApOiBsYW1iZGEuRnVuY3Rpb24ge1xyXG4gICAgICAgIHJldHVybiBuZXcgbGFtYmRhLkZ1bmN0aW9uKHRoaXMsIG5hbWUsIHtcclxuICAgICAgICAgICAgcnVudGltZTogbGFtYmRhLlJ1bnRpbWUuUFlUSE9OXzNfMTEsXHJcbiAgICAgICAgICAgIGhhbmRsZXI6IFwiaGFuZGxlci5sYW1iZGFfaGFuZGxlclwiLFxyXG4gICAgICAgICAgICBjb2RlOiBsYW1iZGEuQ29kZS5mcm9tQXNzZXQoY29kZVBhdGgpLFxyXG4gICAgICAgICAgICB0aW1lb3V0OiBjZGsuRHVyYXRpb24uc2Vjb25kcygzMCksXHJcbiAgICAgICAgICAgIGVudmlyb25tZW50OiBlbnZpcm9ubWVudCB8fCB7fSxcclxuICAgICAgICB9KTtcclxuICAgIH1cclxuXHJcbiAgICBwcml2YXRlIHNldHVwQ29nbml0bygpOiB2b2lkIHtcclxuICAgICAgICAvLyBVc2VyIFBvb2xcclxuICAgICAgICB0aGlzLnVzZXJQb29sID0gbmV3IGNvZ25pdG8uVXNlclBvb2wodGhpcywgXCJVc2VyUG9vbFwiLCB7XHJcbiAgICAgICAgICAgIHVzZXJQb29sTmFtZTogXCJ1c2VyLXBvb2xcIixcclxuICAgICAgICAgICAgc2VsZlNpZ25VcEVuYWJsZWQ6IHRydWUsXHJcbiAgICAgICAgICAgIHNpZ25JbkFsaWFzZXM6IHtcclxuICAgICAgICAgICAgICAgIGVtYWlsOiB0cnVlLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBhdXRvVmVyaWZ5OiB7XHJcbiAgICAgICAgICAgICAgICBlbWFpbDogdHJ1ZSxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICAgICAgcGFzc3dvcmRQb2xpY3k6IHtcclxuICAgICAgICAgICAgICAgIG1pbkxlbmd0aDogOCxcclxuICAgICAgICAgICAgICAgIHJlcXVpcmVMb3dlcmNhc2U6IHRydWUsXHJcbiAgICAgICAgICAgICAgICByZXF1aXJlVXBwZXJjYXNlOiB0cnVlLFxyXG4gICAgICAgICAgICAgICAgcmVxdWlyZURpZ2l0czogdHJ1ZSxcclxuICAgICAgICAgICAgICAgIHJlcXVpcmVTeW1ib2xzOiBmYWxzZSxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgLy8gVXNlciBQb29sIENsaWVudFxyXG4gICAgICAgIHRoaXMudXNlclBvb2xDbGllbnQgPSBuZXcgY29nbml0by5Vc2VyUG9vbENsaWVudCh0aGlzLCBcIlVzZXJQb29sQ2xpZW50XCIsIHtcclxuICAgICAgICAgICAgdXNlclBvb2w6IHRoaXMudXNlclBvb2wsXHJcbiAgICAgICAgICAgIGdlbmVyYXRlU2VjcmV0OiBmYWxzZSxcclxuICAgICAgICAgICAgYXV0aEZsb3dzOiB7XHJcbiAgICAgICAgICAgICAgICBhZG1pblVzZXJQYXNzd29yZDogdHJ1ZSxcclxuICAgICAgICAgICAgICAgIHVzZXJQYXNzd29yZDogdHJ1ZSxcclxuICAgICAgICAgICAgICAgIHVzZXJTcnA6IHRydWUsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgfSk7XHJcblxyXG4gICAgICAgIC8vIE9wdGlvbmFsOiBQb3N0Q29uZmlybWF0aW9uIExhbWJkYSB0byBzYXZlIG5ldyB1c2VycyBpbiBEeW5hbW9EQlxyXG4gICAgICAgIGNvbnN0IHBvc3RDb25maXJtYXRpb25MYW1iZGEgPSB0aGlzLmNyZWF0ZUxhbWJkYShcclxuICAgICAgICAgICAgXCJTYXZlVXNlck9uQ29nbml0b0NyZWF0aW9uXCIsXHJcbiAgICAgICAgICAgIFwibGFtYmRhcy9zYXZlX3VzZXJfb25fY29nbml0b19jcmVhdGlvblwiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICBVU0VSU19UQUJMRV9OQU1FOiB0aGlzLnVzZXJzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIC8vIEdyYW50IER5bmFtb0RCIHBlcm1pc3Npb25zIHRvIHBvc3QtY29uZmlybWF0aW9uIGxhbWJkYVxyXG4gICAgICAgIHRoaXMudXNlcnNUYWJsZS5ncmFudFdyaXRlRGF0YShwb3N0Q29uZmlybWF0aW9uTGFtYmRhKTtcclxuXHJcbiAgICAgICAgdGhpcy51c2VyUG9vbC5hZGRUcmlnZ2VyKFxyXG4gICAgICAgICAgICBjb2duaXRvLlVzZXJQb29sT3BlcmF0aW9uLlBPU1RfQ09ORklSTUFUSU9OLFxyXG4gICAgICAgICAgICBwb3N0Q29uZmlybWF0aW9uTGFtYmRhLFxyXG4gICAgICAgICk7XHJcbiAgICB9XHJcblxyXG4gICAgcHJpdmF0ZSBzZXR1cExhbWJkYXMoKTogdm9pZCB7XHJcbiAgICAgICAgLy8gQ3JlYXRlIExhbWJkYXMgd2l0aCBlbnZpcm9ubWVudCB2YXJpYWJsZXNcclxuICAgICAgICBjb25zdCBsaXN0RXhlcmNpc2VzTGFtYmRhID0gdGhpcy5jcmVhdGVMYW1iZGEoXHJcbiAgICAgICAgICAgIFwiTGlzdEV4ZXJjaXNlc0xhbWJkYVwiLFxyXG4gICAgICAgICAgICBcImxhbWJkYXMvbGlzdF9leGVyY2lzZXNcIixcclxuICAgICAgICAgICAge1xyXG4gICAgICAgICAgICAgICAgRVhFUkNJU0VTX1RBQkxFX05BTUU6IHRoaXMuZXhlcmNpc2VzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIGNvbnN0IGdlbmVyYXRlQWRkaXRpb25MYW1iZGEgPSB0aGlzLmNyZWF0ZUxhbWJkYShcclxuICAgICAgICAgICAgXCJHZW5lcmF0ZUFkZGl0aW9uTGFtYmRhXCIsXHJcbiAgICAgICAgICAgIFwibGFtYmRhcy9nZW5lcmF0ZV9hZGRpdGlvblwiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICAvLyBUb0RvOiBwcm9iYWJseSBub3QgbmVlZGVkIGhlcmUgKG5vIGFjY2VzcyB0byBEQi9Vc2VyLXRhYmxlIGluIHRoZSBsYW1iZGEpIC0tPiB3aWxsIGxvb2sgaW50byBpdCB0b21vcnJvdyAoSk9OQVMpXHJcbiAgICAgICAgICAgICAgICAvLyBEZWZpbml0ZWx5IG5lZWQgaGVyZSB+IFRoaW1vblxyXG4gICAgICAgICAgICAgICAgRVhFUkNJU0VTX1RBQkxFX05BTUU6IHRoaXMuZXhlcmNpc2VzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgICAgICAgICAgVVNFUlNfVEFCTEVfTkFNRTogdGhpcy51c2Vyc1RhYmxlLnRhYmxlTmFtZSxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICApO1xyXG5cclxuICAgICAgICBjb25zdCBnZW5lcmF0ZU11bHRpcGxpY2F0aW9uTGFtYmRhID0gdGhpcy5jcmVhdGVMYW1iZGEoXHJcbiAgICAgICAgICAgIFwiR2VuZXJhdGVNdWx0aXBsaWNhdGlvbkxhbWJkYVwiLFxyXG4gICAgICAgICAgICBcImxhbWJkYXMvZ2VuZXJhdGVfbXVsdGlwbGljYXRpb25cIixcclxuICAgICAgICAgICAge1xyXG4gICAgICAgICAgICAgICAgLy8gVG9EbzogcHJvYmFibHkgbm90IG5lZWRlZCBoZXJlIChubyBhY2Nlc3MgdG8gREIvVXNlci10YWJsZSBpbiB0aGUgbGFtYmRhKSAtLT4gd2lsbCBsb29rIGludG8gaXQgdG9tb3Jyb3cgKEpPTkFTKVxyXG4gICAgICAgICAgICAgICAgLy8gRGVmaW5pdGVseSBuZWVkIGhlcmUgfiBUaGltb25cclxuICAgICAgICAgICAgICAgIEVYRVJDSVNFU19UQUJMRV9OQU1FOiB0aGlzLmV4ZXJjaXNlc1RhYmxlLnRhYmxlTmFtZSxcclxuICAgICAgICAgICAgICAgIFVTRVJTX1RBQkxFX05BTUU6IHRoaXMudXNlcnNUYWJsZS50YWJsZU5hbWUsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgKTtcclxuXHJcbiAgICAgICAgY29uc3QgZ2VuZXJhdGVEZXJpdmF0aXZlTGFtYmRhID0gdGhpcy5jcmVhdGVMYW1iZGEoXHJcbiAgICAgICAgICAgIFwiR2VuZXJhdGVEZXJpdmF0aXZlTGFtYmRhXCIsXHJcbiAgICAgICAgICAgIFwibGFtYmRhcy9nZW5lcmF0ZV9kZXJpdmF0aXZlXCIsXHJcbiAgICAgICAgICAgIHtcclxuICAgICAgICAgICAgICAgIC8vIFRvRG86IHByb2JhYmx5IG5vdCBuZWVkZWQgaGVyZSAobm8gYWNjZXNzIHRvIERCL1VzZXItdGFibGUgaW4gdGhlIGxhbWJkYSkgLS0+IHdpbGwgbG9vayBpbnRvIGl0IHRvbW9ycm93IChKT05BUylcclxuICAgICAgICAgICAgICAgIC8vIERlZmluaXRlbHkgbmVlZCBoZXJlIH4gVGhpbW9uXHJcbiAgICAgICAgICAgICAgICBFWEVSQ0lTRVNfVEFCTEVfTkFNRTogdGhpcy5leGVyY2lzZXNUYWJsZS50YWJsZU5hbWUsXHJcbiAgICAgICAgICAgICAgICBVU0VSU19UQUJMRV9OQU1FOiB0aGlzLnVzZXJzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIGNvbnN0IGdlbmVyYXRlRXhlcmNpc2VzTGFtYmRhID0gdGhpcy5jcmVhdGVMYW1iZGEoXHJcbiAgICAgICAgICAgIFwiR2VuZXJhdGVFeGVyY2lzZXNMYW1iZGFcIixcclxuICAgICAgICAgICAgXCJsYW1iZGFzL2dlbmVyYXRlX2V4ZXJjaXNlc1wiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICBFWEVSQ0lTRVNfVEFCTEVfTkFNRTogdGhpcy5leGVyY2lzZXNUYWJsZS50YWJsZU5hbWUsXHJcbiAgICAgICAgICAgICAgICBVU0VSU19UQUJMRV9OQU1FOiB0aGlzLnVzZXJzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIGNvbnN0IHVzZXJTaWdudXBMYW1iZGEgPSB0aGlzLmNyZWF0ZUxhbWJkYShcclxuICAgICAgICAgICAgXCJVc2VyU2lnbnVwTGFtYmRhXCIsXHJcbiAgICAgICAgICAgIFwibGFtYmRhcy91c2VyX3NpZ251cFwiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICBDT0dOSVRPX1VTRVJfUE9PTF9JRDogdGhpcy51c2VyUG9vbC51c2VyUG9vbElkLFxyXG4gICAgICAgICAgICAgICAgQ09HTklUT19DTElFTlRfSUQ6IHRoaXMudXNlclBvb2xDbGllbnQudXNlclBvb2xDbGllbnRJZCxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICApO1xyXG5cclxuICAgICAgICBjb25zdCB1c2VyTG9naW5MYW1iZGEgPSB0aGlzLmNyZWF0ZUxhbWJkYShcclxuICAgICAgICAgICAgXCJVc2VyTG9naW5MYW1iZGFcIixcclxuICAgICAgICAgICAgXCJsYW1iZGFzL3VzZXJfbG9naW5cIixcclxuICAgICAgICAgICAge1xyXG4gICAgICAgICAgICAgICAgQ09HTklUT19VU0VSX1BPT0xfSUQ6IHRoaXMudXNlclBvb2wudXNlclBvb2xJZCxcclxuICAgICAgICAgICAgICAgIENPR05JVE9fQ0xJRU5UX0lEOiB0aGlzLnVzZXJQb29sQ2xpZW50LnVzZXJQb29sQ2xpZW50SWQsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgKTtcclxuXHJcbiAgICAgICAgLy8gR3JhbnQgRHluYW1vREIgcGVybWlzc2lvbnNcclxuICAgICAgICB0aGlzLmV4ZXJjaXNlc1RhYmxlLmdyYW50UmVhZERhdGEobGlzdEV4ZXJjaXNlc0xhbWJkYSk7XHJcblxyXG4gICAgICAgIC8vIENyZWF0ZSBBUEkgR2F0ZXdheVxyXG4gICAgICAgIGNvbnN0IGFwaSA9IG5ldyBhcGlnYXRld2F5LlJlc3RBcGkodGhpcywgXCJFTGVhcm5pbmdBcGlcIiwge1xyXG4gICAgICAgICAgICByZXN0QXBpTmFtZTogXCJFLUxlYXJuaW5nIEFQSVwiLFxyXG4gICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJBUEkgZm9yIHRoZSBlLWxlYXJuaW5nIHBsYXRmb3JtXCIsXHJcbiAgICAgICAgICAgIGRlZmF1bHRDb3JzUHJlZmxpZ2h0T3B0aW9uczoge1xyXG4gICAgICAgICAgICAgICAgYWxsb3dPcmlnaW5zOiBbXCIqXCJdLFxyXG4gICAgICAgICAgICAgICAgYWxsb3dNZXRob2RzOiBbXCJHRVRcIiwgXCJQT1NUXCIsIFwiT1BUSU9OU1wiXSxcclxuICAgICAgICAgICAgICAgIGFsbG93SGVhZGVyczogW1wiQ29udGVudC1UeXBlXCIsIFwiQXV0aG9yaXphdGlvblwiXSxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgY29uc3QgY2VydCA9IG5ldyBhY20uQ2VydGlmaWNhdGUoXHJcbiAgICAgICAgICAgIHRoaXMsXHJcbiAgICAgICAgICAgIFwiRHVtbXlDZXJ0aWZpY2F0ZVwiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICBkb21haW5OYW1lOiBcImVsZWFybmluZy5sb2NhbGhvc3RcIlxyXG4gICAgICAgICAgICB9XHJcbiAgICAgICAgKVxyXG5cclxuICAgICAgICBjb25zdCBkb21haW5OYW1lID0gbmV3IGFwaWdhdGV3YXkuRG9tYWluTmFtZSh0aGlzLCBcIkN1c3RvbURvbWFpblwiLCB7XHJcbiAgICAgICAgICAgIGRvbWFpbk5hbWU6IFwiZWxlYXJuaW5nLmxvY2FsaG9zdFwiLFxyXG4gICAgICAgICAgICBjZXJ0aWZpY2F0ZTogY2VydCxcclxuICAgICAgICAgICAgZW5kcG9pbnRUeXBlOiBhcGlnYXRld2F5LkVuZHBvaW50VHlwZS5FREdFLFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICAvLyBBZGQgcmVzb3VyY2VzXHJcbiAgICAgICAgY29uc3QgZXhlcmNpc2VzID0gYXBpLnJvb3QuYWRkUmVzb3VyY2UoXCJleGVyY2lzZXNcIik7XHJcbiAgICAgICAgY29uc3QgZ2VuZXJhdGVBZGRpdGlvbiA9IGFwaS5yb290LmFkZFJlc291cmNlKFwiZ2VuZXJhdGVfYWRkaXRpb25cIik7XHJcbiAgICAgICAgY29uc3QgZ2VuZXJhdGVNdWx0aXBsaWNhdGlvbiA9IGFwaS5yb290LmFkZFJlc291cmNlKFxyXG4gICAgICAgICAgICBcImdlbmVyYXRlX211bHRpcGxpY2F0aW9uXCIsXHJcbiAgICAgICAgKTtcclxuICAgICAgICBjb25zdCBnZW5lcmF0ZURlcml2YXRpdmUgPSBhcGkucm9vdC5hZGRSZXNvdXJjZShcImdlbmVyYXRlX2Rlcml2YXRpdmVcIik7XHJcbiAgICAgICAgY29uc3QgZ2VuZXJhdGVFeGVyY2lzZXMgPSBhcGkucm9vdC5hZGRSZXNvdXJjZShcImdlbmVyYXRlX2V4ZXJjaXNlc1wiKTtcclxuICAgICAgICBjb25zdCBhdXRoID0gYXBpLnJvb3QuYWRkUmVzb3VyY2UoXCJhdXRoXCIpO1xyXG4gICAgICAgIGNvbnN0IHNpZ251cCA9IGF1dGguYWRkUmVzb3VyY2UoXCJzaWdudXBcIik7XHJcbiAgICAgICAgY29uc3QgbG9naW4gPSBhdXRoLmFkZFJlc291cmNlKFwibG9naW5cIik7XHJcblxyXG4gICAgICAgIC8vIENvbW1lbnRlZCBvdXQgQ29nbml0byBhdXRob3JpemVyIGFzIGluIG9yaWdpbmFsIFB5dGhvbiBjb2RlXHJcbiAgICAgICAgLy8gY29uc3QgYXV0aG9yaXplciA9IG5ldyBhcGlnYXRld2F5LkNvZ25pdG9Vc2VyUG9vbHNBdXRob3JpemVyKFxyXG4gICAgICAgIC8vICAgdGhpcyxcclxuICAgICAgICAvLyAgICdDb2duaXRvQXV0aG9yaXplcicsXHJcbiAgICAgICAgLy8gICB7XHJcbiAgICAgICAgLy8gICAgIGNvZ25pdG9Vc2VyUG9vbHM6IFt0aGlzLnVzZXJQb29sXSxcclxuICAgICAgICAvLyAgIH1cclxuICAgICAgICAvLyApO1xyXG5cclxuICAgICAgICAvLyBBZGQgbWV0aG9kc1xyXG4gICAgICAgIGV4ZXJjaXNlcy5hZGRNZXRob2QoXHJcbiAgICAgICAgICAgIFwiR0VUXCIsXHJcbiAgICAgICAgICAgIG5ldyBhcGlnYXRld2F5LkxhbWJkYUludGVncmF0aW9uKGxpc3RFeGVyY2lzZXNMYW1iZGEpLFxyXG4gICAgICAgICk7XHJcbiAgICAgICAgLy8gYXV0aG9yaXplcjogYXV0aG9yaXplcixcclxuICAgICAgICAvLyBhdXRob3JpemF0aW9uVHlwZTogYXBpZ2F0ZXdheS5BdXRob3JpemF0aW9uVHlwZS5DT0dOSVRPLFxyXG5cclxuICAgICAgICBnZW5lcmF0ZUFkZGl0aW9uLmFkZE1ldGhvZChcclxuICAgICAgICAgICAgXCJQT1NUXCIsXHJcbiAgICAgICAgICAgIG5ldyBhcGlnYXRld2F5LkxhbWJkYUludGVncmF0aW9uKGdlbmVyYXRlQWRkaXRpb25MYW1iZGEpLFxyXG4gICAgICAgICk7XHJcbiAgICAgICAgLy8gYXV0aG9yaXplcjogYXV0aG9yaXplcixcclxuICAgICAgICAvLyBhdXRob3JpemF0aW9uVHlwZTogYXBpZ2F0ZXdheS5BdXRob3JpemF0aW9uVHlwZS5DT0dOSVRPLFxyXG5cclxuICAgICAgICBnZW5lcmF0ZU11bHRpcGxpY2F0aW9uLmFkZE1ldGhvZChcclxuICAgICAgICAgICAgXCJQT1NUXCIsXHJcbiAgICAgICAgICAgIG5ldyBhcGlnYXRld2F5LkxhbWJkYUludGVncmF0aW9uKGdlbmVyYXRlTXVsdGlwbGljYXRpb25MYW1iZGEpLFxyXG4gICAgICAgICk7XHJcbiAgICAgICAgLy8gYXV0aG9yaXplcjogYXV0aG9yaXplcixcclxuICAgICAgICAvLyBhdXRob3JpemF0aW9uVHlwZTogYXBpZ2F0ZXdheS5BdXRob3JpemF0aW9uVHlwZS5DT0dOSVRPLFxyXG5cclxuICAgICAgICBnZW5lcmF0ZURlcml2YXRpdmUuYWRkTWV0aG9kKFxyXG4gICAgICAgICAgICBcIkdFVFwiLFxyXG4gICAgICAgICAgICBuZXcgYXBpZ2F0ZXdheS5MYW1iZGFJbnRlZ3JhdGlvbihnZW5lcmF0ZURlcml2YXRpdmVMYW1iZGEpLFxyXG4gICAgICAgICk7XHJcbiAgICAgICAgLy8gYXV0aG9yaXplcjogYXV0aG9yaXplcixcclxuICAgICAgICAvLyBhdXRob3JpemF0aW9uVHlwZTogYXBpZ2F0ZXdheS5BdXRob3JpemF0aW9uVHlwZS5DT0dOSVRPLFxyXG5cclxuICAgICAgICBnZW5lcmF0ZUV4ZXJjaXNlcy5hZGRNZXRob2QoXHJcbiAgICAgICAgICAgIFwiUE9TVFwiLFxyXG4gICAgICAgICAgICBuZXcgYXBpZ2F0ZXdheS5MYW1iZGFJbnRlZ3JhdGlvbihnZW5lcmF0ZUV4ZXJjaXNlc0xhbWJkYSksXHJcbiAgICAgICAgKTtcclxuXHJcbiAgICAgICAgc2lnbnVwLmFkZE1ldGhvZChcclxuICAgICAgICAgICAgXCJQT1NUXCIsXHJcbiAgICAgICAgICAgIG5ldyBhcGlnYXRld2F5LkxhbWJkYUludGVncmF0aW9uKHVzZXJTaWdudXBMYW1iZGEpLFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIGxvZ2luLmFkZE1ldGhvZChcIlBPU1RcIiwgbmV3IGFwaWdhdGV3YXkuTGFtYmRhSW50ZWdyYXRpb24odXNlckxvZ2luTGFtYmRhKSk7XHJcblxyXG4gICAgICAgIC8vIE1hcCBBUEkgdG8gY3VzdG9tIGRvbWFpblxyXG4gICAgICAgIGRvbWFpbk5hbWUuYWRkQmFzZVBhdGhNYXBwaW5nKGFwaSk7XHJcbiAgICAgICAgbmV3IGNkay5DZm5PdXRwdXQodGhpcywgXCJBUElcIiwge1xyXG4gICAgICAgICAgICB2YWx1ZTogZG9tYWluTmFtZS5kb21haW5OYW1lLFxyXG4gICAgICAgIH0pO1xyXG4gICAgfVxyXG59XHJcbiJdfQ==