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
            websiteIndexDocument: "index.html",
            publicReadAccess: true,
            blockPublicAccess: new s3.BlockPublicAccess({
                blockPublicAcls: false,
                blockPublicPolicy: false,
                ignorePublicAcls: false,
                restrictPublicBuckets: false,
            }),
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
        this.exercisesTable.grantReadWriteData(generateExercisesLambda);
        this.usersTable.grantReadData(generateExercisesLambda);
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
        // Add resources
        const exercises = api.root.addResource("exercises");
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
        generateExercises.addMethod("POST", new apigateway.LambdaIntegration(generateExercisesLambda));
        // authorizer: authorizer,
        // authorizationType: apigateway.AuthorizationType.COGNITO,
        signup.addMethod("POST", new apigateway.LambdaIntegration(userSignupLambda));
        login.addMethod("POST", new apigateway.LambdaIntegration(userLoginLambda));
    }
}
exports.ELearningStack = ELearningStack;
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZS1sZWFybmluZy1zdGFjay5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uLy4uL2xpYi9lLWxlYXJuaW5nLXN0YWNrLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUEsaURBQW1DO0FBRW5DLHlEQUEyQztBQUMzQyx5REFBMkM7QUFDM0MsaUZBQW1FO0FBQ25FLCtEQUFpRDtBQUNqRCxpRUFBbUQ7QUFDbkQsdURBQXlDO0FBQ3pDLHdFQUEwRDtBQUMxRCx1RUFBeUQ7QUFDekQsbUVBQXFEO0FBTXJELE1BQWEsY0FBZSxTQUFRLEdBQUcsQ0FBQyxLQUFLO0lBTXpDLFlBQVksS0FBZ0IsRUFBRSxFQUFVLEVBQUUsS0FBMkI7UUFDakUsS0FBSyxDQUFDLEtBQUssRUFBRSxFQUFFLEVBQUUsS0FBSyxDQUFDLENBQUM7UUFFeEIsbUJBQW1CO1FBQ25CLE1BQU0sS0FBSyxHQUFHLElBQUksR0FBRyxDQUFDLEtBQUssQ0FBQyxJQUFJLEVBQUUsZ0JBQWdCLEVBQUU7WUFDaEQsaUJBQWlCLEVBQUUsR0FBRyxDQUFDLFFBQVEsQ0FBQyxPQUFPLENBQUMsR0FBRyxDQUFDO1NBQy9DLENBQUMsQ0FBQztRQUVILE1BQU0sS0FBSyxHQUFHLElBQUksR0FBRyxDQUFDLEtBQUssQ0FBQyxJQUFJLEVBQUUsZ0JBQWdCLENBQUMsQ0FBQztRQUVwRCxLQUFLLENBQUMsZUFBZSxDQUFDLElBQUksYUFBYSxDQUFDLGVBQWUsQ0FBQyxLQUFLLENBQUMsQ0FBQyxDQUFDO1FBQ2hFLHNCQUFzQjtRQUV0QixJQUFJLENBQUMsYUFBYSxFQUFFLENBQUM7UUFDckIsSUFBSSxDQUFDLFlBQVksRUFBRSxDQUFDO1FBQ3BCLElBQUksQ0FBQyxZQUFZLEVBQUUsQ0FBQztRQUNwQixJQUFJLENBQUMsVUFBVSxFQUFFLENBQUM7SUFDdEIsQ0FBQztJQUVPLGFBQWE7UUFDakIsY0FBYztRQUNkLElBQUksQ0FBQyxVQUFVLEdBQUcsSUFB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QTBCO1FBQzFCLDJEQUEyRDtRQUUzRCxpQkFBaUIsQ0FBQyxTQUFTLENBQ3ZCLE1BQU0sRUFDTixJQUFJLFVBQVUsQ0FBQyxpQkFBaUIsQ0FBQyx1QkFBdUIsQ0FBQyxDQUM1RCxDQUFDO1FBQ0YsMEJBQTBCO1FBQzFCLDJEQUEyRDtRQUUzRCxNQUFNLENBQUMsU0FBUyxDQUNaLE1BQU0sRUFDTixJQUFJLFVBQVUsQ0FBQyxpQkFBaUIsQ0FBQyxnQkFBZ0IsQ0FBQyxDQUNyRCxDQUFDO1FBRUYsS0FBSyxDQUFDLFNBQVMsQ0FBQyxNQUFNLEVBQUUsSUFBSSxVQUFVLENBQUMsaUJBQWlCLENBQUMsZUFBZSxDQUFDLENBQUMsQ0FBQztJQUMvRSxDQUFDO0NBQ0o7QUF6UEQsd0NBeVBDIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0ICogYXMgY2RrIGZyb20gXCJhd3MtY2RrLWxpYlwiO1xyXG5pbXBvcnQgeyBDb25zdHJ1Y3QgfSBmcm9tIFwiY29uc3RydWN0c1wiO1xyXG5pbXBvcnQgKiBhcyBzcXMgZnJvbSBcImF3cy1jZGstbGliL2F3cy1zcXNcIjtcclxuaW1wb3J0ICogYXMgc25zIGZyb20gXCJhd3MtY2RrLWxpYi9hd3Mtc25zXCI7XHJcbmltcG9ydCAqIGFzIHN1YnNjcmlwdGlvbnMgZnJvbSBcImF3cy1jZGstbGliL2F3cy1zbnMtc3Vic2NyaXB0aW9uc1wiO1xyXG5pbXBvcnQgKiBhcyBsYW1iZGEgZnJvbSBcImF3cy1jZGstbGliL2F3cy1sYW1iZGFcIjtcclxuaW1wb3J0ICogYXMgY29nbml0byBmcm9tIFwiYXdzLWNkay1saWIvYXdzLWNvZ25pdG9cIjtcclxuaW1wb3J0ICogYXMgczMgZnJvbSBcImF3cy1jZGstbGliL2F3cy1zM1wiO1xyXG5pbXBvcnQgKiBhcyBzM2RlcGxveSBmcm9tIFwiYXdzLWNkay1saWIvYXdzLXMzLWRlcGxveW1lbnRcIjtcclxuaW1wb3J0ICogYXMgYXBpZ2F0ZXdheSBmcm9tIFwiYXdzLWNkay1saWIvYXdzLWFwaWdhdGV3YXlcIjtcclxuaW1wb3J0ICogYXMgZHluYW1vZGIgZnJvbSBcImF3cy1jZGstbGliL2F3cy1keW5hbW9kYlwiO1xyXG5cclxuaW50ZXJmYWNlIEVMZWFybmluZ1N0YWNrUHJvcHMgZXh0ZW5kcyBjZGsuU3RhY2tQcm9wcyB7XHJcbiAgICBpc0xvY2FsPzogYm9vbGVhbjtcclxufVxyXG5cclxuZXhwb3J0IGNsYXNzIEVMZWFybmluZ1N0YWNrIGV4dGVuZHMgY2RrLlN0YWNrIHtcclxuICAgIHByaXZhdGUgdXNlclBvb2w6IGNvZ25pdG8uVXNlclBvb2w7XHJcbiAgICBwcml2YXRlIHVzZXJQb29sQ2xpZW50OiBjb2duaXRvLlVzZXJQb29sQ2xpZW50O1xyXG4gICAgcHJpdmF0ZSB1c2Vyc1RhYmxlOiBkeW5hbW9kYi5UYWJsZTtcclxuICAgIHByaXZhdGUgZXhlcmNpc2VzVGFibGU6IGR5bmFtb2RiLlRhYmxlO1xyXG5cclxuICAgIGNvbnN0cnVjdG9yKHNjb3BlOiBDb25zdHJ1Y3QsIGlkOiBzdHJpbmcsIHByb3BzPzogRUxlYXJuaW5nU3RhY2tQcm9wcykge1xyXG4gICAgICAgIHN1cGVyKHNjb3BlLCBpZCwgcHJvcHMpO1xyXG5cclxuICAgICAgICAvLyByZWdpb24gVEVNUE9SQVJZXHJcbiAgICAgICAgY29uc3QgcXVldWUgPSBuZXcgc3FzLlF1ZXVlKHRoaXMsIFwiU2FtcGxlQXBwUXVldWVcIiwge1xyXG4gICAgICAgICAgICB2aXNpYmlsaXR5VGltZW91dDogY2RrLkR1cmF0aW9uLnNlY29uZHMoMzAwKSxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgY29uc3QgdG9waWMgPSBuZXcgc25zLlRvcGljKHRoaXMsIFwiU2FtcGxlQXBwVG9waWNcIik7XHJcblxyXG4gICAgICAgIHRvcGljLmFkZFN1YnNjcmlwdGlvbihuZXcgc3Vic2NyaXB0aW9ucy5TcXNTdWJzY3JpcHRpb24ocXVldWUpKTtcclxuICAgICAgICAvLyBlbmRyZWdpb24gVEVNUE9SQVJZXHJcblxyXG4gICAgICAgIHRoaXMuc2V0dXBEeW5hbW9EQigpO1xyXG4gICAgICAgIHRoaXMuc2V0dXBDb2duaXRvKCk7XHJcbiAgICAgICAgdGhpcy5zZXR1cExhbWJkYXMoKTtcclxuICAgICAgICB0aGlzLnNldHVwV2ViVUkoKTtcclxuICAgIH1cclxuXHJcbiAgICBwcml2YXRlIHNldHVwRHluYW1vREIoKTogdm9pZCB7XHJcbiAgICAgICAgLy8gVXNlcnMgVGFibGVcclxuICAgICAgICB0aGlzLnVzZXJzVGFibGUgPSBuZXcgZHluYW1vZGIuVGFibGUodGhpcywgXCJVc2Vyc1wiLCB7XHJcbiAgICAgICAgICAgIHRhYmxlTmFtZTogXCJVc2Vyc1wiLFxyXG4gICAgICAgICAgICBwYXJ0aXRpb25LZXk6IHtcclxuICAgICAgICAgICAgICAgIG5hbWU6IFwiaWRcIixcclxuICAgICAgICAgICAgICAgIHR5cGU6IGR5bmFtb2RiLkF0dHJpYnV0ZVR5cGUuU1RSSU5HLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBiaWxsaW5nTW9kZTogZHluYW1vZGIuQmlsbGluZ01vZGUuUEFZX1BFUl9SRVFVRVNULFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICAvLyBPcHRpb25hbCBHU0kgZm9yIGVtYWlsIGxvb2t1cCAoQ29nbml0by1jb21wYXRpYmxlKVxyXG4gICAgICAgIHRoaXMudXNlcnNUYWJsZS5hZGRHbG9iYWxTZWNvbmRhcnlJbmRleCh7XHJcbiAgICAgICAgICAgIGluZGV4TmFtZTogXCJFbWFpbEluZGV4XCIsXHJcbiAgICAgICAgICAgIHBhcnRpdGlvbktleToge1xyXG4gICAgICAgICAgICAgICAgbmFtZTogXCJlbWFpbFwiLFxyXG4gICAgICAgICAgICAgICAgdHlwZTogZHluYW1vZGIuQXR0cmlidXRlVHlwZS5TVFJJTkcsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgICAgIHByb2plY3Rpb25UeXBlOiBkeW5hbW9kYi5Qcm9qZWN0aW9uVHlwZS5BTEwsXHJcbiAgICAgICAgfSk7XHJcblxyXG4gICAgICAgIC8vIPCfj4vvuI/igI3imYLvuI8gRXhlcmNpc2VzIFRhYmxlXHJcbiAgICAgICAgdGhpcy5leGVyY2lzZXNUYWJsZSA9IG5ldyBkeW5hbW9kYi5UYWJsZSh0aGlzLCBcIkV4ZXJjaXNlc1wiLCB7XHJcbiAgICAgICAgICAgIHRhYmxlTmFtZTogXCJFeGVyY2lzZXNcIixcclxuICAgICAgICAgICAgcGFydGl0aW9uS2V5OiB7XHJcbiAgICAgICAgICAgICAgICBuYW1lOiBcInVzZXJJZFwiLFxyXG4gICAgICAgICAgICAgICAgdHlwZTogZHluYW1vZGIuQXR0cmlidXRlVHlwZS5TVFJJTkcsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgICAgIHNvcnRLZXk6IHtcclxuICAgICAgICAgICAgICAgIG5hbWU6IFwiZXhlcmNpc2VJZFwiLFxyXG4gICAgICAgICAgICAgICAgdHlwZTogZHluYW1vZGIuQXR0cmlidXRlVHlwZS5TVFJJTkcsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgICAgIGJpbGxpbmdNb2RlOiBkeW5hbW9kYi5CaWxsaW5nTW9kZS5QQVlfUEVSX1JFUVVFU1QsXHJcbiAgICAgICAgfSk7XHJcblxyXG4gICAgICAgIC8vIOKchSBPdXRwdXRzIGZvciB2aXNpYmlsaXR5XHJcbiAgICAgICAgbmV3IGNkay5DZm5PdXRwdXQodGhpcywgXCJVc2Vyc1RhYmxlTmFtZVwiLCB7XHJcbiAgICAgICAgICAgIHZhbHVlOiB0aGlzLnVzZXJzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgIH0pO1xyXG4gICAgICAgIG5ldyBjZGsuQ2ZuT3V0cHV0KHRoaXMsIFwiRXhlcmNpc2VzVGFibGVOYW1lXCIsIHtcclxuICAgICAgICAgICAgdmFsdWU6IHRoaXMuZXhlcmNpc2VzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgIH0pO1xyXG4gICAgfVxyXG5cclxuICAgIHByaXZhdGUgc2V0dXBXZWJVSSgpOiB2b2lkIHtcclxuICAgICAgICAvLyBDcmVhdGUgYW4gUzMgYnVja2V0IHRvIGhvc3QgdGhlIHdlYiBVSVxyXG4gICAgICAgIGNvbnN0IHdlYlVpQnVja2V0ID0gbmV3IHMzLkJ1Y2tldCh0aGlzLCBcIldlYlVJQnVja2V0XCIsIHtcclxuICAgICAgICAgICAgd2Vic2l0ZUluZGV4RG9jdW1lbnQ6IFwiaW5kZXguaHRtbFwiLFxyXG4gICAgICAgICAgICBwdWJsaWNSZWFkQWNjZXNzOiB0cnVlLFxyXG4gICAgICAgICAgICBibG9ja1B1YmxpY0FjY2VzczogbmV3IHMzLkJsb2NrUHVibGljQWNjZXNzKHtcclxuICAgICAgICAgICAgICAgIGJsb2NrUHVibGljQWNsczogZmFsc2UsXHJcbiAgICAgICAgICAgICAgICBibG9ja1B1YmxpY1BvbGljeTogZmFsc2UsXHJcbiAgICAgICAgICAgICAgICBpZ25vcmVQdWJsaWNBY2xzOiBmYWxzZSxcclxuICAgICAgICAgICAgICAgIHJlc3RyaWN0UHVibGljQnVja2V0czogZmFsc2UsXHJcbiAgICAgICAgICAgIH0pLFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICAvLyBEZXBsb3kgbG9jYWwgJ3dlYnVpJyBmb2xkZXIgdG8gUzNcclxuICAgICAgICBuZXcgczNkZXBsb3kuQnVja2V0RGVwbG95bWVudCh0aGlzLCBcIkRlcGxveVdlYlVJXCIsIHtcclxuICAgICAgICAgICAgc291cmNlczogW3MzZGVwbG95LlNvdXJjZS5hc3NldChcIi4vd2ViX3VpL1wiKV0sXHJcbiAgICAgICAgICAgIHJldGFpbk9uRGVsZXRlOiBmYWxzZSxcclxuICAgICAgICAgICAgZGVzdGluYXRpb25CdWNrZXQ6IHdlYlVpQnVja2V0LFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICBuZXcgY2RrLkNmbk91dHB1dCh0aGlzLCBcIldlYlVJQnVja2V0VVJMXCIsIHtcclxuICAgICAgICAgICAgdmFsdWU6IHdlYlVpQnVja2V0LmJ1Y2tldFdlYnNpdGVVcmwsXHJcbiAgICAgICAgICAgIGRlc2NyaXB0aW9uOiBcIlVSTCBmb3IgdGhlIHdlYiBVSVwiLFxyXG4gICAgICAgIH0pO1xyXG4gICAgfVxyXG5cclxuICAgIHByaXZhdGUgY3JlYXRlTGFtYmRhKFxyXG4gICAgICAgIG5hbWU6IHN0cmluZyxcclxuICAgICAgICBjb2RlUGF0aDogc3RyaW5nLFxyXG4gICAgICAgIGVudmlyb25tZW50PzogeyBba2V5OiBzdHJpbmddOiBzdHJpbmcgfSxcclxuICAgICk6IGxhbWJkYS5GdW5jdGlvbiB7XHJcbiAgICAgICAgcmV0dXJuIG5ldyBsYW1iZGEuRnVuY3Rpb24odGhpcywgbmFtZSwge1xyXG4gICAgICAgICAgICBydW50aW1lOiBsYW1iZGEuUnVudGltZS5QWVRIT05fM18xMSxcclxuICAgICAgICAgICAgaGFuZGxlcjogXCJoYW5kbGVyLmxhbWJkYV9oYW5kbGVyXCIsXHJcbiAgICAgICAgICAgIGNvZGU6IGxhbWJkYS5Db2RlLmZyb21Bc3NldChjb2RlUGF0aCksXHJcbiAgICAgICAgICAgIHRpbWVvdXQ6IGNkay5EdXJhdGlvbi5zZWNvbmRzKDMwKSxcclxuICAgICAgICAgICAgZW52aXJvbm1lbnQ6IGVudmlyb25tZW50IHx8IHt9LFxyXG4gICAgICAgIH0pO1xyXG4gICAgfVxyXG5cclxuICAgIHByaXZhdGUgc2V0dXBDb2duaXRvKCk6IHZvaWQge1xyXG4gICAgICAgIC8vIFVzZXIgUG9vbFxyXG4gICAgICAgIHRoaXMudXNlclBvb2wgPSBuZXcgY29nbml0by5Vc2VyUG9vbCh0aGlzLCBcIlVzZXJQb29sXCIsIHtcclxuICAgICAgICAgICAgdXNlclBvb2xOYW1lOiBcInVzZXItcG9vbFwiLFxyXG4gICAgICAgICAgICBzZWxmU2lnblVwRW5hYmxlZDogdHJ1ZSxcclxuICAgICAgICAgICAgc2lnbkluQWxpYXNlczoge1xyXG4gICAgICAgICAgICAgICAgZW1haWw6IHRydWUsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgICAgIGF1dG9WZXJpZnk6IHtcclxuICAgICAgICAgICAgICAgIGVtYWlsOiB0cnVlLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBwYXNzd29yZFBvbGljeToge1xyXG4gICAgICAgICAgICAgICAgbWluTGVuZ3RoOiA4LFxyXG4gICAgICAgICAgICAgICAgcmVxdWlyZUxvd2VyY2FzZTogdHJ1ZSxcclxuICAgICAgICAgICAgICAgIHJlcXVpcmVVcHBlcmNhc2U6IHRydWUsXHJcbiAgICAgICAgICAgICAgICByZXF1aXJlRGlnaXRzOiB0cnVlLFxyXG4gICAgICAgICAgICAgICAgcmVxdWlyZVN5bWJvbHM6IGZhbHNlLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICAvLyBVc2VyIFBvb2wgQ2xpZW50XHJcbiAgICAgICAgdGhpcy51c2VyUG9vbENsaWVudCA9IG5ldyBjb2duaXRvLlVzZXJQb29sQ2xpZW50KHRoaXMsIFwiVXNlclBvb2xDbGllbnRcIiwge1xyXG4gICAgICAgICAgICB1c2VyUG9vbDogdGhpcy51c2VyUG9vbCxcclxuICAgICAgICAgICAgZ2VuZXJhdGVTZWNyZXQ6IGZhbHNlLFxyXG4gICAgICAgICAgICBhdXRoRmxvd3M6IHtcclxuICAgICAgICAgICAgICAgIGFkbWluVXNlclBhc3N3b3JkOiB0cnVlLFxyXG4gICAgICAgICAgICAgICAgdXNlclBhc3N3b3JkOiB0cnVlLFxyXG4gICAgICAgICAgICAgICAgdXNlclNycDogdHJ1ZSxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgLy8gT3B0aW9uYWw6IFBvc3RDb25maXJtYXRpb24gTGFtYmRhIHRvIHNhdmUgbmV3IHVzZXJzIGluIER5bmFtb0RCXHJcbiAgICAgICAgY29uc3QgcG9zdENvbmZpcm1hdGlvbkxhbWJkYSA9IHRoaXMuY3JlYXRlTGFtYmRhKFxyXG4gICAgICAgICAgICBcIlNhdmVVc2VyT25Db2duaXRvQ3JlYXRpb25cIixcclxuICAgICAgICAgICAgXCJsYW1iZGFzL3NhdmVfdXNlcl9vbl9jb2duaXRvX2NyZWF0aW9uXCIsXHJcbiAgICAgICAgICAgIHtcclxuICAgICAgICAgICAgICAgIFVTRVJTX1RBQkxFX05BTUU6IHRoaXMudXNlcnNUYWJsZS50YWJsZU5hbWUsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgKTtcclxuXHJcbiAgICAgICAgLy8gR3JhbnQgRHluYW1vREIgcGVybWlzc2lvbnMgdG8gcG9zdC1jb25maXJtYXRpb24gbGFtYmRhXHJcbiAgICAgICAgdGhpcy51c2Vyc1RhYmxlLmdyYW50V3JpdGVEYXRhKHBvc3RDb25maXJtYXRpb25MYW1iZGEpO1xyXG5cclxuICAgICAgICB0aGlzLnVzZXJQb29sLmFkZFRyaWdnZXIoXHJcbiAgICAgICAgICAgIGNvZ25pdG8uVXNlclBvb2xPcGVyYXRpb24uUE9TVF9DT05GSVJNQVRJT04sXHJcbiAgICAgICAgICAgIHBvc3RDb25maXJtYXRpb25MYW1iZGEsXHJcbiAgICAgICAgKTtcclxuICAgIH1cclxuXHJcbiAgICBwcml2YXRlIHNldHVwTGFtYmRhcygpOiB2b2lkIHtcclxuICAgICAgICAvLyBDcmVhdGUgTGFtYmRhcyB3aXRoIGVudmlyb25tZW50IHZhcmlhYmxlc1xyXG4gICAgICAgIGNvbnN0IGxpc3RFeGVyY2lzZXNMYW1iZGEgPSB0aGlzLmNyZWF0ZUxhbWJkYShcclxuICAgICAgICAgICAgXCJMaXN0RXhlcmNpc2VzTGFtYmRhXCIsXHJcbiAgICAgICAgICAgIFwibGFtYmRhcy9saXN0X2V4ZXJjaXNlc1wiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICBFWEVSQ0lTRVNfVEFCTEVfTkFNRTogdGhpcy5leGVyY2lzZXNUYWJsZS50YWJsZU5hbWUsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgKTtcclxuXHJcbiAgICAgICAgY29uc3QgZ2VuZXJhdGVFeGVyY2lzZXNMYW1iZGEgPSB0aGlzLmNyZWF0ZUxhbWJkYShcclxuICAgICAgICAgICAgXCJHZW5lcmF0ZUV4ZXJjaXNlc0xhbWJkYVwiLFxyXG4gICAgICAgICAgICBcImxhbWJkYXMvZ2VuZXJhdGVfZXhlcmNpc2VzXCIsXHJcbiAgICAgICAgICAgIHtcclxuICAgICAgICAgICAgICAgIEVYRVJDSVNFU19UQUJMRV9OQU1FOiB0aGlzLmV4ZXJjaXNlc1RhYmxlLnRhYmxlTmFtZSxcclxuICAgICAgICAgICAgICAgIFVTRVJTX1RBQkxFX05BTUU6IHRoaXMudXNlcnNUYWJsZS50YWJsZU5hbWUsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgKTtcclxuXHJcbiAgICAgICAgY29uc3QgdXNlclNpZ251cExhbWJkYSA9IHRoaXMuY3JlYXRlTGFtYmRhKFxyXG4gICAgICAgICAgICBcIlVzZXJTaWdudXBMYW1iZGFcIixcclxuICAgICAgICAgICAgXCJsYW1iZGFzL3VzZXJfc2lnbnVwXCIsXHJcbiAgICAgICAgICAgIHtcclxuICAgICAgICAgICAgICAgIENPR05JVE9fVVNFUl9QT09MX0lEOiB0aGlzLnVzZXJQb29sLnVzZXJQb29sSWQsXHJcbiAgICAgICAgICAgICAgICBDT0dOSVRPX0NMSUVOVF9JRDogdGhpcy51c2VyUG9vbENsaWVudC51c2VyUG9vbENsaWVudElkLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIGNvbnN0IHVzZXJMb2dpbkxhbWJkYSA9IHRoaXMuY3JlYXRlTGFtYmRhKFxyXG4gICAgICAgICAgICBcIlVzZXJMb2dpbkxhbWJkYVwiLFxyXG4gICAgICAgICAgICBcImxhbWJkYXMvdXNlcl9sb2dpblwiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICBDT0dOSVRPX1VTRVJfUE9PTF9JRDogdGhpcy51c2VyUG9vbC51c2VyUG9vbElkLFxyXG4gICAgICAgICAgICAgICAgQ09HTklUT19DTElFTlRfSUQ6IHRoaXMudXNlclBvb2xDbGllbnQudXNlclBvb2xDbGllbnRJZCxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICApO1xyXG5cclxuICAgICAgICAvLyBHcmFudCBEeW5hbW9EQiBwZXJtaXNzaW9uc1xyXG4gICAgICAgIHRoaXMuZXhlcmNpc2VzVGFibGUuZ3JhbnRSZWFkRGF0YShsaXN0RXhlcmNpc2VzTGFtYmRhKTtcclxuICAgICAgICB0aGlzLmV4ZXJjaXNlc1RhYmxlLmdyYW50UmVhZFdyaXRlRGF0YShnZW5lcmF0ZUV4ZXJjaXNlc0xhbWJkYSk7XHJcbiAgICAgICAgdGhpcy51c2Vyc1RhYmxlLmdyYW50UmVhZERhdGEoZ2VuZXJhdGVFeGVyY2lzZXNMYW1iZGEpO1xyXG5cclxuICAgICAgICAvLyBDcmVhdGUgQVBJIEdhdGV3YXlcclxuICAgICAgICBjb25zdCBhcGkgPSBuZXcgYXBpZ2F0ZXdheS5SZXN0QXBpKHRoaXMsIFwiRUxlYXJuaW5nQXBpXCIsIHtcclxuICAgICAgICAgICAgcmVzdEFwaU5hbWU6IFwiRS1MZWFybmluZyBBUElcIixcclxuICAgICAgICAgICAgZGVzY3JpcHRpb246IFwiQVBJIGZvciB0aGUgZS1sZWFybmluZyBwbGF0Zm9ybVwiLFxyXG4gICAgICAgICAgICBkZWZhdWx0Q29yc1ByZWZsaWdodE9wdGlvbnM6IHtcclxuICAgICAgICAgICAgICAgIGFsbG93T3JpZ2luczogW1wiKlwiXSxcclxuICAgICAgICAgICAgICAgIGFsbG93TWV0aG9kczogW1wiR0VUXCIsIFwiUE9TVFwiLCBcIk9QVElPTlNcIl0sXHJcbiAgICAgICAgICAgICAgICBhbGxvd0hlYWRlcnM6IFtcIkNvbnRlbnQtVHlwZVwiLCBcIkF1dGhvcml6YXRpb25cIl0sXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgfSk7XHJcblxyXG4gICAgICAgIC8vIEFkZCByZXNvdXJjZXNcclxuICAgICAgICBjb25zdCBleGVyY2lzZXMgPSBhcGkucm9vdC5hZGRSZXNvdXJjZShcImV4ZXJjaXNlc1wiKTtcclxuICAgICAgICBjb25zdCBnZW5lcmF0ZUV4ZXJjaXNlcyA9IGFwaS5yb290LmFkZFJlc291cmNlKFwiZ2VuZXJhdGVfZXhlcmNpc2VzXCIpO1xyXG4gICAgICAgIGNvbnN0IGF1dGggPSBhcGkucm9vdC5hZGRSZXNvdXJjZShcImF1dGhcIik7XHJcbiAgICAgICAgY29uc3Qgc2lnbnVwID0gYXV0aC5hZGRSZXNvdXJjZShcInNpZ251cFwiKTtcclxuICAgICAgICBjb25zdCBsb2dpbiA9IGF1dGguYWRkUmVzb3VyY2UoXCJsb2dpblwiKTtcclxuXHJcbiAgICAgICAgLy8gQ29tbWVudGVkIG91dCBDb2duaXRvIGF1dGhvcml6ZXIgYXMgaW4gb3JpZ2luYWwgUHl0aG9uIGNvZGVcclxuICAgICAgICAvLyBjb25zdCBhdXRob3JpemVyID0gbmV3IGFwaWdhdGV3YXkuQ29nbml0b1VzZXJQb29sc0F1dGhvcml6ZXIoXHJcbiAgICAgICAgLy8gICB0aGlzLFxyXG4gICAgICAgIC8vICAgJ0NvZ25pdG9BdXRob3JpemVyJyxcclxuICAgICAgICAvLyAgIHtcclxuICAgICAgICAvLyAgICAgY29nbml0b1VzZXJQb29sczogW3RoaXMudXNlclBvb2xdLFxyXG4gICAgICAgIC8vICAgfVxyXG4gICAgICAgIC8vICk7XHJcblxyXG4gICAgICAgIC8vIEFkZCBtZXRob2RzXHJcbiAgICAgICAgZXhlcmNpc2VzLmFkZE1ldGhvZChcclxuICAgICAgICAgICAgXCJHRVRcIixcclxuICAgICAgICAgICAgbmV3IGFwaWdhdGV3YXkuTGFtYmRhSW50ZWdyYXRpb24obGlzdEV4ZXJjaXNlc0xhbWJkYSksXHJcbiAgICAgICAgKTtcclxuICAgICAgICAvLyBhdXRob3JpemVyOiBhdXRob3JpemVyLFxyXG4gICAgICAgIC8vIGF1dGhvcml6YXRpb25UeXBlOiBhcGlnYXRld2F5LkF1dGhvcml6YXRpb25UeXBlLkNPR05JVE8sXHJcblxyXG4gICAgICAgIGdlbmVyYXRlRXhlcmNpc2VzLmFkZE1ldGhvZChcclxuICAgICAgICAgICAgXCJQT1NUXCIsXHJcbiAgICAgICAgICAgIG5ldyBhcGlnYXRld2F5LkxhbWJkYUludGVncmF0aW9uKGdlbmVyYXRlRXhlcmNpc2VzTGFtYmRhKSxcclxuICAgICAgICApO1xyXG4gICAgICAgIC8vIGF1dGhvcml6ZXI6IGF1dGhvcml6ZXIsXHJcbiAgICAgICAgLy8gYXV0aG9yaXphdGlvblR5cGU6IGFwaWdhdGV3YXkuQXV0aG9yaXphdGlvblR5cGUuQ09HTklUTyxcclxuXHJcbiAgICAgICAgc2lnbnVwLmFkZE1ldGhvZChcclxuICAgICAgICAgICAgXCJQT1NUXCIsXHJcbiAgICAgICAgICAgIG5ldyBhcGlnYXRld2F5LkxhbWJkYUludGVncmF0aW9uKHVzZXJTaWdudXBMYW1iZGEpLFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIGxvZ2luLmFkZE1ldGhvZChcIlBPU1RcIiwgbmV3IGFwaWdhdGV3YXkuTGFtYmRhSW50ZWdyYXRpb24odXNlckxvZ2luTGFtYmRhKSk7XHJcbiAgICB9XHJcbn1cclxuIl19