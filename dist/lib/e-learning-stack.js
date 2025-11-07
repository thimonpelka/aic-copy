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
//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZS1sZWFybmluZy1zdGFjay5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uLy4uL2xpYi9lLWxlYXJuaW5nLXN0YWNrLnRzIl0sIm5hbWVzIjpbXSwibWFwcGluZ3MiOiI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUEsaURBQW1DO0FBRW5DLHlEQUEyQztBQUMzQyx5REFBMkM7QUFDM0MsaUZBQW1FO0FBQ25FLCtEQUFpRDtBQUNqRCxpRUFBbUQ7QUFDbkQsdURBQXlDO0FBQ3pDLHdFQUEwRDtBQUMxRCx1RUFBeUQ7QUFDekQsbUVBQXFEO0FBT3JELE1BQWEsY0FBZSxTQUFRLEdBQUcsQ0FBQyxLQUFLO0lBUXpDLFlBQVksS0FBZ0IsRUFBRSxFQUFVLEVBQUUsS0FBMkI7UUFDakUsS0FBSyxDQUFDLEtBQUssRUFBRSxFQUFFLEVBQUUsS0FBSyxDQUFDLENBQUM7UUFFeEIsSUFBSSxDQUFDLE9BQU8sR0FBRyxLQUFLLEVBQUUsT0FBTyxJQUFJLEtBQUssQ0FBQztRQUN2Qyx1Q0FBdUM7UUFDdkMsSUFBSSxDQUFDLFVBQVUsR0FBRyxLQUFLLEVBQUUsVUFBVSxJQUFJLHdCQUF3QixDQUFDO1FBRWhFLG1CQUFtQjtRQUNuQixNQUFNLEtBQUssR0FBRyxJQUFJLEdBQUcsQ0FBQyxLQUFLLENBQUMsSUFBSSxFQUFFLGdCQUFnQixFQUFFO1lBQ2hELGlCQUFpQixFQUFFLEdBQUcsQ0FBQyxRQUFRLENBQUMsT0FBTyxDQUFDLEdBQUcsQ0FBQztTQUMvQyxDQUFDLENBQUM7UUFFSCxNQUFNLEtBQUssR0FBRyxJQUFJLEdBQUcsQ0FBQyxLQUFLLENBQUMsSUFBSSxFQUFFLGdCQUFnQixDQUFDLENBQUM7UUFFcEQsS0FBSyxDQUFDLGVBQWUsQ0FBQyxJQUFJLGFBQWEsQ0FBQyxlQUFlLENBQUMsS0FBSyxDQUFDLENBQUMsQ0FBQztRQUNoRSxzQkFBc0I7UUFFdEIsSUFBSSxDQUFDLGFBQWEsRUFBRSxDQUFDO1FBQ3JCLElBQUksQ0FBQyxZQUFZLEVBQUUsQ0FBQztRQUNwQixJQUFJLENBQUMsWUFBWSxFQUFFLENBQUM7UUFDcEIsSUFBSSxDQUFDLFVBQVUsRUFBRSxDQUFDO0lBQ3RCLENBQUM7SUFFTyxhQUFhO1FBQ2pCLGNBQWM7UUFDZCxJQUFJLENBQUMsVUFBVSxHQUFHLElBQUksUUFBUSxDQUFDLEtBQUssQ0FBQyxJQUFJLEVBQUUsT0FBTyxFQUFFO1lBQ2hELFNBQVMsRUFBRSxPQUFPO1lBQ2xCLFlBQVksRUFBRTtnQkFDVixJQUFJLEVBQUUsSUFBSTtnQkFDVixJQUFJLEVBQUUsUUFBUSxDQUFDLGFBQWEsQ0FBQyxNQUFNO2FBQ3RDO1lBQ0QsV0FBVyxFQUFFLFFBQVEsQ0FBQyxXQUFXLENBQUMsZUFBZTtTQUNwRCxDQUFDLENBQUM7UUFFSCxxREFBcUQ7UUFDckQsSUFBSSxDQUFDLFVBQVUsQ0FBQyx1QkFBdUIsQ0FBQztZQUNwQyxTQUFTLEVBQUUsWUFBWTtZQUN2QixZQUFZLEVBQUU7Z0JBQ1YsSUFBSSxFQUFFLE9BQU87Z0JBQ2IsSUFBSSxFQUFFLFFBQVEsQ0FBQyxhQUFhLENBQUMsTUFBTTthQUN0QztZQUNELGNBQWMsRUFBRSxRQUFRLENBQUMsY0FBYyxDQUFDLEdBQUc7U0FDOUMsQ0FBQyxDQUFDO1FBRUgseUJBQXlCO1FBQ3pCLElBQUksQ0FBQyxjQUFjLEdBQUcsSUFBSSxRQUFRLENBQUMsS0FBSyxDQUFDLElBQUksRUFBRSxXQUFXLEVBQUU7WUFDeEQsU0FBUyxFQUFFLFdBQVc7WUFDdEIsWUFBWSxFQUFFO2dCQUNWLElBQUksRUFBRSxRQUFRO2dCQUNkLElBQUksRUFBRSxRQUFRLENBQUMsYUFBYSxDQUFDLE1BQU07YUFDdEM7WUFDRCxPQUFPLEVBQUU7Z0JBQ0wsSUFBSSxFQUFFLFlBQVk7Z0JBQ2xCLElBQUksRUFBRSxRQUFRLENBQUMsYUFBYSxDQUFDLE1BQU07YUFDdEM7WUFDRCxXQUFXLEVBQUUsUUFBUSxDQUFDLFdBQVcsQ0FBQyxlQUFlO1NBQ3BELENBQUMsQ0FBQztRQUVILDJCQUEyQjtRQUMzQixJQUFJLEdBQUcsQ0FBQyxTQUFTLENBQUMsSUFBSSxFQUFFLGdCQUFnQixFQUFFO1lBQ3RDLEtBQUssRUFBRSxJQUFJLENBQUMsVUFBVSxDQUFDLFNBQVM7U0FDbkMsQ0FBQyxDQUFDO1FBQ0gsSUFBSSxHQUFHLENBQUMsU0FBUyxDQUFDLElBQUksRUFBRSxvQkFBb0IsRUFBRTtZQUMxQyxLQUFLLEVBQUUsSUFBSSxDQUFDLGNBQWMsQ0FBQyxTQUFTO1NBQ3ZDLENBQUMsQ0FBQztJQUNQLENBQUM7SUFFTyxVQUFVO1FBQ2QseUNBQXlDO1FBQ3pDLE1BQU0sV0FBVyxHQUFHLElBQUksRUFBRSxDQUFDLE1BQU0sQ0FBQyxJQUFJLEVBQUUsYUFBYSxFQUFFO1lBQ25ELFVBQVUsRUFBRSxJQUFJLENBQUMsVUFBVTtZQUMzQixvQkFBb0IsRUFBRSxZQUFZO1lBQ2xDLGdCQUFnQixFQUFFLElBQUk7WUFDdEIsaUJBQWlCLEVBQUUsSUFBSSxFQUFFLENBQUMsaUJBQWlCLENBQUM7Z0JBQ3hDLGVBQWUsRUFBRSxLQUFLO2dCQUN0QixpQkFBaUIsRUFBRSxLQUFLO2dCQUN4QixnQkFBZ0IsRUFBRSxLQUFLO2dCQUN2QixxQkFBcUIsRUFBRSxLQUFLO2FBQy9CLENBQUM7WUFDRixhQUFhLEVBQUUsR0FBRyxDQUFDLGFBQWEsQ0FBQyxPQUFPO1lBQ3hDLGlCQUFpQixFQUFFLElBQUk7U0FDMUIsQ0FBQyxDQUFDO1FBRUgsb0NBQW9DO1FBQ3BDLElBQUksUUFBUSxDQUFDLGdCQUFnQixDQUFDLElBQUksRUFBRSxhQUFhLEVBQUU7WUFDL0MsT0FBTyxFQUFFLENBQUMsUUFBUSxDQUFDLE1BQU0sQ0FBQyxLQUFLLENBQUMsV0FBVyxDQUFDLENBQUM7WUFDN0MsY0FBYyxFQUFFLEtBQUs7WUFDckIsaUJBQWlCLEVBQUUsV0FBVztTQUNqQyxDQUFDLENBQUM7UUFFSCxJQUFJLEdBQUcsQ0FBQyxTQUFTLENBQUMsSUFBSSxFQUFFLGdCQUFnQixFQUFFO1lBQ3RDLEtBQUssRUFBRSxXQUFXLENBQUMsZ0JBQWdCO1lBQ25DLFdBQVcsRUFBRSxvQkFBb0I7U0FDcEMsQ0FBQyxDQUFDO0lBQ1AsQ0FBQztJQUVPLFlBQVksQ0FDaEIsSUFBWSxFQUNaLFFBQWdCLEVBQ2hCLFdBQXVDO1FBRXZDLE9BQU8sSUFBSSxNQUFNLENBQUMsUUFBUSxDQUFDLElBQUksRUFBRSxJQUFJLEVBQUU7WUFDbkMsT0FBTyxFQUFFLE1BQU0sQ0FBQyxPQUFPLENBQUMsV0FBVztZQUNuQyxPQUFPLEVBQUUsd0JBQXdCO1lBQ2pDLElBQUksRUFBRSxNQUFNLENBQUMsSUFBSSxDQUFDLFNBQVMsQ0FBQyxRQUFRLENBQUM7WUFDckMsT0FBTyxFQUFFLEdBQUcsQ0FBQyxRQUFRLENBQUMsT0FBTyxDQUFDLEVBQUUsQ0FBQztZQUNqQyxXQUFXLEVBQUUsV0FBVyxJQUFJLEVBQUU7U0FDakMsQ0FBQyxDQUFDO0lBQ1AsQ0FBQztJQUVPLFlBQVk7UUFDaEIsWUFBWTtRQUNaLElBQUksQ0FBQyxRQUFRLEdBQUcsSUFBSSxPQUFPLENBQUMsUUFBUSxDQUFDLElBQUksRUFBRSxVQUFVLEVBQUU7WUFDbkQsWUFBWSxFQUFFLFdBQVc7WUFDekIsaUJBQWlCLEVBQUUsSUFBSTtZQUN2QixhQUFhLEVBQUU7Z0JBQ1gsS0FBSyxFQUFFLElBQUk7YUFDZDtZQUNELFVBQVUsRUFBRTtnQkFDUixLQUFLLEVBQUUsSUFBSTthQUNkO1lBQ0QsY0FBYyxFQUFFO2dCQUNaLFNBQVMsRUFBRSxDQUFDO2dCQUNaLGdCQUFnQixFQUFFLElBQUk7Z0JBQ3RCLGdCQUFnQixFQUFFLElBQUk7Z0JBQ3RCLGFBQWEsRUFBRSxJQUFJO2dCQUNuQixjQUFjLEVBQUUsS0FBSzthQUN4QjtTQUNKLENBQUMsQ0FBQztRQUVILG1CQUFtQjtRQUNuQixJQUFJLENBQUMsY0FBYyxHQUFHLElBQUksT0FBTyxDQUFDLGNBQWMsQ0FBQyxJQUFJLEVBQUUsZ0JBQWdCLEVBQUU7WUFDckUsUUFBUSxFQUFFLElBQUksQ0FBQyxRQUFRO1lBQ3ZCLGNBQWMsRUFBRSxLQUFLO1lBQ3JCLFNBQVMsRUFBRTtnQkFDUCxpQkFBaUIsRUFBRSxJQUFJO2dCQUN2QixZQUFZLEVBQUUsSUFBSTtnQkFDbEIsT0FBTyxFQUFFLElBQUk7YUFDaEI7U0FDSixDQUFDLENBQUM7UUFFSCxrRUFBa0U7UUFDbEUsTUFBTSxzQkFBc0IsR0FBRyxJQUFJLENBQUMsWUFBWSxDQUM1QywyQkFBMkIsRUFDM0IsdUNBQXVDLEVBQ3ZDO1lBQ0ksZ0JBQWdCLEVBQUUsSUFBSSxDQUFDLFVBQVUsQ0FBQyxTQUFTO1NBQzlDLENBQ0osQ0FBQztRQUVGLHlEQUF5RDtRQUN6RCxJQUFJLENBQUMsVUFBVSxDQUFDLGNBQWMsQ0FBQyxzQkFBc0IsQ0FBQyxDQUFDO1FBRXZELElBQUksQ0FBQyxRQUFRLENBQUMsVUFBVSxDQUNwQixPQUFPLENBQUMsaUJBQWlCLENBQUMsaUJBQWlCLEVBQzNDLHNCQUFzQixDQUN6QixDQUFDO0lBQ04sQ0FBQztJQUVPLFlBQVk7UUFDaEIsNENBQTRDO1FBQzVDLE1BQU0sbUJBQW1CLEdBQUcsSUFBSSxDQUFDLFlBQVksQ0FDekMscUJBQXFCLEVBQ3JCLHdCQUF3QixFQUN4QjtZQUNJLG9CQUFvQixFQUFFLElBQUksQ0FBQyxjQUFjLENBQUMsU0FBUztTQUN0RCxDQUNKLENBQUM7UUFFRixNQUFNLHVCQUF1QixHQUFHLElBQUksQ0FBQyxZQUFZLENBQzdDLHlCQUF5QixFQUN6Qiw0QkFBNEIsRUFDNUI7WUFDSSxvQkFBb0IsRUFBRSxJQUFJLENBQUMsY0FBYyxDQUFDLFNBQVM7WUFDbkQsZ0JBQWdCLEVBQUUsSUFBSSxDQUFDLFVBQVUsQ0FBQyxTQUFTO1NBQzlDLENBQ0osQ0FBQztRQUVGLE1BQU0sZ0JBQWdCLEdBQUcsSUFBSSxDQUFDLFlBQVksQ0FDdEMsa0JBQWtCLEVBQ2xCLHFCQUFxQixFQUNyQjtZQUNJLG9CQUFvQixFQUFFLElBQUksQ0FBQyxRQUFRLENBQUMsVUFBVTtZQUM5QyxpQkFBaUIsRUFBRSxJQUFJLENBQUMsY0FBYyxDQUFDLGdCQUFnQjtTQUMxRCxDQUNKLENBQUM7UUFFRixNQUFNLGVBQWUsR0FBRyxJQUFJLENBQUMsWUFBWSxDQUNyQyxpQkFBaUIsRUFDakIsb0JBQW9CLEVBQ3BCO1lBQ0ksb0JBQW9CLEVBQUUsSUFBSSxDQUFDLFFBQVEsQ0FBQyxVQUFVO1lBQzlDLGlCQUFpQixFQUFFLElBQUksQ0FBQyxjQUFjLENBQUMsZ0JBQWdCO1NBQzFELENBQ0osQ0FBQztRQUVGLDZCQUE2QjtRQUM3QixJQUFJLENBQUMsY0FBYyxDQUFDLGFBQWEsQ0FBQyxtQkFBbUIsQ0FBQyxDQUFDO1FBQ3ZELElBQUksQ0FBQyxjQUFjLENBQUMsa0JBQWtCLENBQUMsdUJBQXVCLENBQUMsQ0FBQztRQUNoRSxJQUFJLENBQUMsVUFBVSxDQUFDLGFBQWEsQ0FBQyx1QkFBdUIsQ0FBQyxDQUFDO1FBRXZELHFCQUFxQjtRQUNyQixNQUFNLEdBQUcsR0FBRyxJQUFJLFVBQVUsQ0FBQyxPQUFPLENBQUMsSUFBSSxFQUFFLGNBQWMsRUFBRTtZQUNyRCxXQUFXLEVBQUUsZ0JBQWdCO1lBQzdCLFdBQVcsRUFBRSxpQ0FBaUM7WUFDOUMsMkJBQTJCLEVBQUU7Z0JBQ3pCLFlBQVksRUFBRSxDQUFDLEdBQUcsQ0FBQztnQkFDbkIsWUFBWSxFQUFFLENBQUMsS0FBSyxFQUFFLE1BQU0sRUFBRSxTQUFTLENBQUM7Z0JBQ3hDLFlBQVksRUFBRSxDQUFDLGNBQWMsRUFBRSxlQUFlLENBQUM7YUFDbEQ7U0FDSixDQUFDLENBQUM7UUFFSCxnQkFBZ0I7UUFDaEIsTUFBTSxTQUFTLEdBQUcsR0FBRyxDQUFDLElBQUksQ0FBQyxXQUFXLENBQUMsV0FBVyxDQUFDLENBQUM7UUFDcEQsTUFBTSxpQkFBaUIsR0FBRyxHQUFHLENBQUMsSUFBSSxDQUFDLFdBQVcsQ0FBQyxvQkFBb0IsQ0FBQyxDQUFDO1FBQ3JFLE1BQU0sSUFBSSxHQUFHLEdBQUcsQ0FBQyxJQUFJLENBQUMsV0FBVyxDQUFDLE1BQU0sQ0FBQyxDQUFDO1FBQzFDLE1BQU0sTUFBTSxHQUFHLElBQUksQ0FBQyxXQUFXLENBQUMsUUFBUSxDQUFDLENBQUM7UUFDMUMsTUFBTSxLQUFLLEdBQUcsSUFBSSxDQUFDLFdBQVcsQ0FBQyxPQUFPLENBQUMsQ0FBQztRQUV4Qyw4REFBOEQ7UUFDOUQsZ0VBQWdFO1FBQ2hFLFVBQVU7UUFDVix5QkFBeUI7UUFDekIsTUFBTTtRQUNOLHlDQUF5QztRQUN6QyxNQUFNO1FBQ04sS0FBSztRQUVMLGNBQWM7UUFDZCxTQUFTLENBQUMsU0FBUyxDQUNmLEtBQUssRUFDTCxJQUFJLFVBQVUsQ0FBQyxpQkFBaUIsQ0FBQyxtQkFBbUIsQ0FBQyxDQUN4RCxDQUFDO1FBQ0YsMEJBQTBCO1FBQzFCLDJEQUEyRDtRQUUzRCxpQkFBaUIsQ0FBQyxTQUFTLENBQ3ZCLE1BQU0sRUFDTixJQUFJLFVBQVUsQ0FBQyxpQkFBaUIsQ0FBQyx1QkFBdUIsQ0FBQyxDQUM1RCxDQUFDO1FBQ0YsMEJBQTBCO1FBQzFCLDJEQUEyRDtRQUUzRCxNQUFNLENBQUMsU0FBUyxDQUNaLE1BQU0sRUFDTixJQUFJLFVBQVUsQ0FBQyxpQkFBaUIsQ0FBQyxnQkFBZ0IsQ0FBQyxDQUNyRCxDQUFDO1FBRUYsS0FBSyxDQUFDLFNBQVMsQ0FBQyxNQUFNLEVBQUUsSUFBSSxVQUFVLENBQUMsaUJBQWlCLENBQUMsZUFBZSxDQUFDLENBQUMsQ0FBQztJQUMvRSxDQUFDO0NBQ0o7QUFsUUQsd0NBa1FDIiwic291cmNlc0NvbnRlbnQiOlsiaW1wb3J0ICogYXMgY2RrIGZyb20gXCJhd3MtY2RrLWxpYlwiO1xyXG5pbXBvcnQgeyBDb25zdHJ1Y3QgfSBmcm9tIFwiY29uc3RydWN0c1wiO1xyXG5pbXBvcnQgKiBhcyBzcXMgZnJvbSBcImF3cy1jZGstbGliL2F3cy1zcXNcIjtcclxuaW1wb3J0ICogYXMgc25zIGZyb20gXCJhd3MtY2RrLWxpYi9hd3Mtc25zXCI7XHJcbmltcG9ydCAqIGFzIHN1YnNjcmlwdGlvbnMgZnJvbSBcImF3cy1jZGstbGliL2F3cy1zbnMtc3Vic2NyaXB0aW9uc1wiO1xyXG5pbXBvcnQgKiBhcyBsYW1iZGEgZnJvbSBcImF3cy1jZGstbGliL2F3cy1sYW1iZGFcIjtcclxuaW1wb3J0ICogYXMgY29nbml0byBmcm9tIFwiYXdzLWNkay1saWIvYXdzLWNvZ25pdG9cIjtcclxuaW1wb3J0ICogYXMgczMgZnJvbSBcImF3cy1jZGstbGliL2F3cy1zM1wiO1xyXG5pbXBvcnQgKiBhcyBzM2RlcGxveSBmcm9tIFwiYXdzLWNkay1saWIvYXdzLXMzLWRlcGxveW1lbnRcIjtcclxuaW1wb3J0ICogYXMgYXBpZ2F0ZXdheSBmcm9tIFwiYXdzLWNkay1saWIvYXdzLWFwaWdhdGV3YXlcIjtcclxuaW1wb3J0ICogYXMgZHluYW1vZGIgZnJvbSBcImF3cy1jZGstbGliL2F3cy1keW5hbW9kYlwiO1xyXG5cclxuaW50ZXJmYWNlIEVMZWFybmluZ1N0YWNrUHJvcHMgZXh0ZW5kcyBjZGsuU3RhY2tQcm9wcyB7XHJcbiAgICBpc0xvY2FsPzogYm9vbGVhbjtcclxuICAgIGJ1Y2tldE5hbWU/OiBzdHJpbmc7XHJcbn1cclxuXHJcbmV4cG9ydCBjbGFzcyBFTGVhcm5pbmdTdGFjayBleHRlbmRzIGNkay5TdGFjayB7XHJcbiAgICBwcml2YXRlIHVzZXJQb29sOiBjb2duaXRvLlVzZXJQb29sO1xyXG4gICAgcHJpdmF0ZSB1c2VyUG9vbENsaWVudDogY29nbml0by5Vc2VyUG9vbENsaWVudDtcclxuICAgIHByaXZhdGUgdXNlcnNUYWJsZTogZHluYW1vZGIuVGFibGU7XHJcbiAgICBwcml2YXRlIGV4ZXJjaXNlc1RhYmxlOiBkeW5hbW9kYi5UYWJsZTtcclxuICAgIHByaXZhdGUgaXNMb2NhbDogYm9vbGVhbjtcclxuICAgIHByaXZhdGUgYnVja2V0TmFtZTogc3RyaW5nO1xyXG5cclxuICAgIGNvbnN0cnVjdG9yKHNjb3BlOiBDb25zdHJ1Y3QsIGlkOiBzdHJpbmcsIHByb3BzPzogRUxlYXJuaW5nU3RhY2tQcm9wcykge1xyXG4gICAgICAgIHN1cGVyKHNjb3BlLCBpZCwgcHJvcHMpO1xyXG5cclxuICAgICAgICB0aGlzLmlzTG9jYWwgPSBwcm9wcz8uaXNMb2NhbCB8fCBmYWxzZTtcclxuICAgICAgICAvLyBHZW5lcmF0ZSBhIHNpbXBsZSwgdmFsaWQgYnVja2V0IG5hbWVcclxuICAgICAgICB0aGlzLmJ1Y2tldE5hbWUgPSBwcm9wcz8uYnVja2V0TmFtZSB8fCBcImVsZWFybmluZy13ZWJ1aS1idWNrZXRcIjtcclxuXHJcbiAgICAgICAgLy8gcmVnaW9uIFRFTVBPUkFSWVxyXG4gICAgICAgIGNvbnN0IHF1ZXVlID0gbmV3IHNxcy5RdWV1ZSh0aGlzLCBcIlNhbXBsZUFwcFF1ZXVlXCIsIHtcclxuICAgICAgICAgICAgdmlzaWJpbGl0eVRpbWVvdXQ6IGNkay5EdXJhdGlvbi5zZWNvbmRzKDMwMCksXHJcbiAgICAgICAgfSk7XHJcblxyXG4gICAgICAgIGNvbnN0IHRvcGljID0gbmV3IHNucy5Ub3BpYyh0aGlzLCBcIlNhbXBsZUFwcFRvcGljXCIpO1xyXG5cclxuICAgICAgICB0b3BpYy5hZGRTdWJzY3JpcHRpb24obmV3IHN1YnNjcmlwdGlvbnMuU3FzU3Vic2NyaXB0aW9uKHF1ZXVlKSk7XHJcbiAgICAgICAgLy8gZW5kcmVnaW9uIFRFTVBPUkFSWVxyXG5cclxuICAgICAgICB0aGlzLnNldHVwRHluYW1vREIoKTtcclxuICAgICAgICB0aGlzLnNldHVwQ29nbml0bygpO1xyXG4gICAgICAgIHRoaXMuc2V0dXBMYW1iZGFzKCk7XHJcbiAgICAgICAgdGhpcy5zZXR1cFdlYlVJKCk7XHJcbiAgICB9XHJcblxyXG4gICAgcHJpdmF0ZSBzZXR1cER5bmFtb0RCKCk6IHZvaWQge1xyXG4gICAgICAgIC8vIFVzZXJzIFRhYmxlXHJcbiAgICAgICAgdGhpcy51c2Vyc1RhYmxlID0gbmV3IGR5bmFtb2RiLlRhYmxlKHRoaXMsIFwiVXNlcnNcIiwge1xyXG4gICAgICAgICAgICB0YWJsZU5hbWU6IFwiVXNlcnNcIixcclxuICAgICAgICAgICAgcGFydGl0aW9uS2V5OiB7XHJcbiAgICAgICAgICAgICAgICBuYW1lOiBcImlkXCIsXHJcbiAgICAgICAgICAgICAgICB0eXBlOiBkeW5hbW9kYi5BdHRyaWJ1dGVUeXBlLlNUUklORyxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICAgICAgYmlsbGluZ01vZGU6IGR5bmFtb2RiLkJpbGxpbmdNb2RlLlBBWV9QRVJfUkVRVUVTVCxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgLy8gT3B0aW9uYWwgR1NJIGZvciBlbWFpbCBsb29rdXAgKENvZ25pdG8tY29tcGF0aWJsZSlcclxuICAgICAgICB0aGlzLnVzZXJzVGFibGUuYWRkR2xvYmFsU2Vjb25kYXJ5SW5kZXgoe1xyXG4gICAgICAgICAgICBpbmRleE5hbWU6IFwiRW1haWxJbmRleFwiLFxyXG4gICAgICAgICAgICBwYXJ0aXRpb25LZXk6IHtcclxuICAgICAgICAgICAgICAgIG5hbWU6IFwiZW1haWxcIixcclxuICAgICAgICAgICAgICAgIHR5cGU6IGR5bmFtb2RiLkF0dHJpYnV0ZVR5cGUuU1RSSU5HLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBwcm9qZWN0aW9uVHlwZTogZHluYW1vZGIuUHJvamVjdGlvblR5cGUuQUxMLFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICAvLyDwn4+L77iP4oCN4pmC77iPIEV4ZXJjaXNlcyBUYWJsZVxyXG4gICAgICAgIHRoaXMuZXhlcmNpc2VzVGFibGUgPSBuZXcgZHluYW1vZGIuVGFibGUodGhpcywgXCJFeGVyY2lzZXNcIiwge1xyXG4gICAgICAgICAgICB0YWJsZU5hbWU6IFwiRXhlcmNpc2VzXCIsXHJcbiAgICAgICAgICAgIHBhcnRpdGlvbktleToge1xyXG4gICAgICAgICAgICAgICAgbmFtZTogXCJ1c2VySWRcIixcclxuICAgICAgICAgICAgICAgIHR5cGU6IGR5bmFtb2RiLkF0dHJpYnV0ZVR5cGUuU1RSSU5HLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBzb3J0S2V5OiB7XHJcbiAgICAgICAgICAgICAgICBuYW1lOiBcImV4ZXJjaXNlSWRcIixcclxuICAgICAgICAgICAgICAgIHR5cGU6IGR5bmFtb2RiLkF0dHJpYnV0ZVR5cGUuU1RSSU5HLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBiaWxsaW5nTW9kZTogZHluYW1vZGIuQmlsbGluZ01vZGUuUEFZX1BFUl9SRVFVRVNULFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICAvLyDinIUgT3V0cHV0cyBmb3IgdmlzaWJpbGl0eVxyXG4gICAgICAgIG5ldyBjZGsuQ2ZuT3V0cHV0KHRoaXMsIFwiVXNlcnNUYWJsZU5hbWVcIiwge1xyXG4gICAgICAgICAgICB2YWx1ZTogdGhpcy51c2Vyc1RhYmxlLnRhYmxlTmFtZSxcclxuICAgICAgICB9KTtcclxuICAgICAgICBuZXcgY2RrLkNmbk91dHB1dCh0aGlzLCBcIkV4ZXJjaXNlc1RhYmxlTmFtZVwiLCB7XHJcbiAgICAgICAgICAgIHZhbHVlOiB0aGlzLmV4ZXJjaXNlc1RhYmxlLnRhYmxlTmFtZSxcclxuICAgICAgICB9KTtcclxuICAgIH1cclxuXHJcbiAgICBwcml2YXRlIHNldHVwV2ViVUkoKTogdm9pZCB7XHJcbiAgICAgICAgLy8gQ3JlYXRlIGFuIFMzIGJ1Y2tldCB0byBob3N0IHRoZSB3ZWIgVUlcclxuICAgICAgICBjb25zdCB3ZWJVaUJ1Y2tldCA9IG5ldyBzMy5CdWNrZXQodGhpcywgXCJXZWJVSUJ1Y2tldFwiLCB7XHJcbiAgICAgICAgICAgIGJ1Y2tldE5hbWU6IHRoaXMuYnVja2V0TmFtZSxcclxuICAgICAgICAgICAgd2Vic2l0ZUluZGV4RG9jdW1lbnQ6IFwiaW5kZXguaHRtbFwiLFxyXG4gICAgICAgICAgICBwdWJsaWNSZWFkQWNjZXNzOiB0cnVlLFxyXG4gICAgICAgICAgICBibG9ja1B1YmxpY0FjY2VzczogbmV3IHMzLkJsb2NrUHVibGljQWNjZXNzKHtcclxuICAgICAgICAgICAgICAgIGJsb2NrUHVibGljQWNsczogZmFsc2UsXHJcbiAgICAgICAgICAgICAgICBibG9ja1B1YmxpY1BvbGljeTogZmFsc2UsXHJcbiAgICAgICAgICAgICAgICBpZ25vcmVQdWJsaWNBY2xzOiBmYWxzZSxcclxuICAgICAgICAgICAgICAgIHJlc3RyaWN0UHVibGljQnVja2V0czogZmFsc2UsXHJcbiAgICAgICAgICAgIH0pLFxyXG4gICAgICAgICAgICByZW1vdmFsUG9saWN5OiBjZGsuUmVtb3ZhbFBvbGljeS5ERVNUUk9ZLFxyXG4gICAgICAgICAgICBhdXRvRGVsZXRlT2JqZWN0czogdHJ1ZSxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgLy8gRGVwbG95IGxvY2FsICd3ZWJ1aScgZm9sZGVyIHRvIFMzXHJcbiAgICAgICAgbmV3IHMzZGVwbG95LkJ1Y2tldERlcGxveW1lbnQodGhpcywgXCJEZXBsb3lXZWJVSVwiLCB7XHJcbiAgICAgICAgICAgIHNvdXJjZXM6IFtzM2RlcGxveS5Tb3VyY2UuYXNzZXQoXCIuL3dlYl91aS9cIildLFxyXG4gICAgICAgICAgICByZXRhaW5PbkRlbGV0ZTogZmFsc2UsXHJcbiAgICAgICAgICAgIGRlc3RpbmF0aW9uQnVja2V0OiB3ZWJVaUJ1Y2tldCxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgbmV3IGNkay5DZm5PdXRwdXQodGhpcywgXCJXZWJVSUJ1Y2tldFVSTFwiLCB7XHJcbiAgICAgICAgICAgIHZhbHVlOiB3ZWJVaUJ1Y2tldC5idWNrZXRXZWJzaXRlVXJsLFxyXG4gICAgICAgICAgICBkZXNjcmlwdGlvbjogXCJVUkwgZm9yIHRoZSB3ZWIgVUlcIixcclxuICAgICAgICB9KTtcclxuICAgIH1cclxuXHJcbiAgICBwcml2YXRlIGNyZWF0ZUxhbWJkYShcclxuICAgICAgICBuYW1lOiBzdHJpbmcsXHJcbiAgICAgICAgY29kZVBhdGg6IHN0cmluZyxcclxuICAgICAgICBlbnZpcm9ubWVudD86IHsgW2tleTogc3RyaW5nXTogc3RyaW5nIH0sXHJcbiAgICApOiBsYW1iZGEuRnVuY3Rpb24ge1xyXG4gICAgICAgIHJldHVybiBuZXcgbGFtYmRhLkZ1bmN0aW9uKHRoaXMsIG5hbWUsIHtcclxuICAgICAgICAgICAgcnVudGltZTogbGFtYmRhLlJ1bnRpbWUuUFlUSE9OXzNfMTEsXHJcbiAgICAgICAgICAgIGhhbmRsZXI6IFwiaGFuZGxlci5sYW1iZGFfaGFuZGxlclwiLFxyXG4gICAgICAgICAgICBjb2RlOiBsYW1iZGEuQ29kZS5mcm9tQXNzZXQoY29kZVBhdGgpLFxyXG4gICAgICAgICAgICB0aW1lb3V0OiBjZGsuRHVyYXRpb24uc2Vjb25kcygzMCksXHJcbiAgICAgICAgICAgIGVudmlyb25tZW50OiBlbnZpcm9ubWVudCB8fCB7fSxcclxuICAgICAgICB9KTtcclxuICAgIH1cclxuXHJcbiAgICBwcml2YXRlIHNldHVwQ29nbml0bygpOiB2b2lkIHtcclxuICAgICAgICAvLyBVc2VyIFBvb2xcclxuICAgICAgICB0aGlzLnVzZXJQb29sID0gbmV3IGNvZ25pdG8uVXNlclBvb2wodGhpcywgXCJVc2VyUG9vbFwiLCB7XHJcbiAgICAgICAgICAgIHVzZXJQb29sTmFtZTogXCJ1c2VyLXBvb2xcIixcclxuICAgICAgICAgICAgc2VsZlNpZ25VcEVuYWJsZWQ6IHRydWUsXHJcbiAgICAgICAgICAgIHNpZ25JbkFsaWFzZXM6IHtcclxuICAgICAgICAgICAgICAgIGVtYWlsOiB0cnVlLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICAgICBhdXRvVmVyaWZ5OiB7XHJcbiAgICAgICAgICAgICAgICBlbWFpbDogdHJ1ZSxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICAgICAgcGFzc3dvcmRQb2xpY3k6IHtcclxuICAgICAgICAgICAgICAgIG1pbkxlbmd0aDogOCxcclxuICAgICAgICAgICAgICAgIHJlcXVpcmVMb3dlcmNhc2U6IHRydWUsXHJcbiAgICAgICAgICAgICAgICByZXF1aXJlVXBwZXJjYXNlOiB0cnVlLFxyXG4gICAgICAgICAgICAgICAgcmVxdWlyZURpZ2l0czogdHJ1ZSxcclxuICAgICAgICAgICAgICAgIHJlcXVpcmVTeW1ib2xzOiBmYWxzZSxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICB9KTtcclxuXHJcbiAgICAgICAgLy8gVXNlciBQb29sIENsaWVudFxyXG4gICAgICAgIHRoaXMudXNlclBvb2xDbGllbnQgPSBuZXcgY29nbml0by5Vc2VyUG9vbENsaWVudCh0aGlzLCBcIlVzZXJQb29sQ2xpZW50XCIsIHtcclxuICAgICAgICAgICAgdXNlclBvb2w6IHRoaXMudXNlclBvb2wsXHJcbiAgICAgICAgICAgIGdlbmVyYXRlU2VjcmV0OiBmYWxzZSxcclxuICAgICAgICAgICAgYXV0aEZsb3dzOiB7XHJcbiAgICAgICAgICAgICAgICBhZG1pblVzZXJQYXNzd29yZDogdHJ1ZSxcclxuICAgICAgICAgICAgICAgIHVzZXJQYXNzd29yZDogdHJ1ZSxcclxuICAgICAgICAgICAgICAgIHVzZXJTcnA6IHRydWUsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgfSk7XHJcblxyXG4gICAgICAgIC8vIE9wdGlvbmFsOiBQb3N0Q29uZmlybWF0aW9uIExhbWJkYSB0byBzYXZlIG5ldyB1c2VycyBpbiBEeW5hbW9EQlxyXG4gICAgICAgIGNvbnN0IHBvc3RDb25maXJtYXRpb25MYW1iZGEgPSB0aGlzLmNyZWF0ZUxhbWJkYShcclxuICAgICAgICAgICAgXCJTYXZlVXNlck9uQ29nbml0b0NyZWF0aW9uXCIsXHJcbiAgICAgICAgICAgIFwibGFtYmRhcy9zYXZlX3VzZXJfb25fY29nbml0b19jcmVhdGlvblwiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICBVU0VSU19UQUJMRV9OQU1FOiB0aGlzLnVzZXJzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIC8vIEdyYW50IER5bmFtb0RCIHBlcm1pc3Npb25zIHRvIHBvc3QtY29uZmlybWF0aW9uIGxhbWJkYVxyXG4gICAgICAgIHRoaXMudXNlcnNUYWJsZS5ncmFudFdyaXRlRGF0YShwb3N0Q29uZmlybWF0aW9uTGFtYmRhKTtcclxuXHJcbiAgICAgICAgdGhpcy51c2VyUG9vbC5hZGRUcmlnZ2VyKFxyXG4gICAgICAgICAgICBjb2duaXRvLlVzZXJQb29sT3BlcmF0aW9uLlBPU1RfQ09ORklSTUFUSU9OLFxyXG4gICAgICAgICAgICBwb3N0Q29uZmlybWF0aW9uTGFtYmRhLFxyXG4gICAgICAgICk7XHJcbiAgICB9XHJcblxyXG4gICAgcHJpdmF0ZSBzZXR1cExhbWJkYXMoKTogdm9pZCB7XHJcbiAgICAgICAgLy8gQ3JlYXRlIExhbWJkYXMgd2l0aCBlbnZpcm9ubWVudCB2YXJpYWJsZXNcclxuICAgICAgICBjb25zdCBsaXN0RXhlcmNpc2VzTGFtYmRhID0gdGhpcy5jcmVhdGVMYW1iZGEoXHJcbiAgICAgICAgICAgIFwiTGlzdEV4ZXJjaXNlc0xhbWJkYVwiLFxyXG4gICAgICAgICAgICBcImxhbWJkYXMvbGlzdF9leGVyY2lzZXNcIixcclxuICAgICAgICAgICAge1xyXG4gICAgICAgICAgICAgICAgRVhFUkNJU0VTX1RBQkxFX05BTUU6IHRoaXMuZXhlcmNpc2VzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIGNvbnN0IGdlbmVyYXRlRXhlcmNpc2VzTGFtYmRhID0gdGhpcy5jcmVhdGVMYW1iZGEoXHJcbiAgICAgICAgICAgIFwiR2VuZXJhdGVFeGVyY2lzZXNMYW1iZGFcIixcclxuICAgICAgICAgICAgXCJsYW1iZGFzL2dlbmVyYXRlX2V4ZXJjaXNlc1wiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICBFWEVSQ0lTRVNfVEFCTEVfTkFNRTogdGhpcy5leGVyY2lzZXNUYWJsZS50YWJsZU5hbWUsXHJcbiAgICAgICAgICAgICAgICBVU0VSU19UQUJMRV9OQU1FOiB0aGlzLnVzZXJzVGFibGUudGFibGVOYW1lLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgICk7XHJcblxyXG4gICAgICAgIGNvbnN0IHVzZXJTaWdudXBMYW1iZGEgPSB0aGlzLmNyZWF0ZUxhbWJkYShcclxuICAgICAgICAgICAgXCJVc2VyU2lnbnVwTGFtYmRhXCIsXHJcbiAgICAgICAgICAgIFwibGFtYmRhcy91c2VyX3NpZ251cFwiLFxyXG4gICAgICAgICAgICB7XHJcbiAgICAgICAgICAgICAgICBDT0dOSVRPX1VTRVJfUE9PTF9JRDogdGhpcy51c2VyUG9vbC51c2VyUG9vbElkLFxyXG4gICAgICAgICAgICAgICAgQ09HTklUT19DTElFTlRfSUQ6IHRoaXMudXNlclBvb2xDbGllbnQudXNlclBvb2xDbGllbnRJZCxcclxuICAgICAgICAgICAgfSxcclxuICAgICAgICApO1xyXG5cclxuICAgICAgICBjb25zdCB1c2VyTG9naW5MYW1iZGEgPSB0aGlzLmNyZWF0ZUxhbWJkYShcclxuICAgICAgICAgICAgXCJVc2VyTG9naW5MYW1iZGFcIixcclxuICAgICAgICAgICAgXCJsYW1iZGFzL3VzZXJfbG9naW5cIixcclxuICAgICAgICAgICAge1xyXG4gICAgICAgICAgICAgICAgQ09HTklUT19VU0VSX1BPT0xfSUQ6IHRoaXMudXNlclBvb2wudXNlclBvb2xJZCxcclxuICAgICAgICAgICAgICAgIENPR05JVE9fQ0xJRU5UX0lEOiB0aGlzLnVzZXJQb29sQ2xpZW50LnVzZXJQb29sQ2xpZW50SWQsXHJcbiAgICAgICAgICAgIH0sXHJcbiAgICAgICAgKTtcclxuXHJcbiAgICAgICAgLy8gR3JhbnQgRHluYW1vREIgcGVybWlzc2lvbnNcclxuICAgICAgICB0aGlzLmV4ZXJjaXNlc1RhYmxlLmdyYW50UmVhZERhdGEobGlzdEV4ZXJjaXNlc0xhbWJkYSk7XHJcbiAgICAgICAgdGhpcy5leGVyY2lzZXNUYWJsZS5ncmFudFJlYWRXcml0ZURhdGEoZ2VuZXJhdGVFeGVyY2lzZXNMYW1iZGEpO1xyXG4gICAgICAgIHRoaXMudXNlcnNUYWJsZS5ncmFudFJlYWREYXRhKGdlbmVyYXRlRXhlcmNpc2VzTGFtYmRhKTtcclxuXHJcbiAgICAgICAgLy8gQ3JlYXRlIEFQSSBHYXRld2F5XHJcbiAgICAgICAgY29uc3QgYXBpID0gbmV3IGFwaWdhdGV3YXkuUmVzdEFwaSh0aGlzLCBcIkVMZWFybmluZ0FwaVwiLCB7XHJcbiAgICAgICAgICAgIHJlc3RBcGlOYW1lOiBcIkUtTGVhcm5pbmcgQVBJXCIsXHJcbiAgICAgICAgICAgIGRlc2NyaXB0aW9uOiBcIkFQSSBmb3IgdGhlIGUtbGVhcm5pbmcgcGxhdGZvcm1cIixcclxuICAgICAgICAgICAgZGVmYXVsdENvcnNQcmVmbGlnaHRPcHRpb25zOiB7XHJcbiAgICAgICAgICAgICAgICBhbGxvd09yaWdpbnM6IFtcIipcIl0sXHJcbiAgICAgICAgICAgICAgICBhbGxvd01ldGhvZHM6IFtcIkdFVFwiLCBcIlBPU1RcIiwgXCJPUFRJT05TXCJdLFxyXG4gICAgICAgICAgICAgICAgYWxsb3dIZWFkZXJzOiBbXCJDb250ZW50LVR5cGVcIiwgXCJBdXRob3JpemF0aW9uXCJdLFxyXG4gICAgICAgICAgICB9LFxyXG4gICAgICAgIH0pO1xyXG5cclxuICAgICAgICAvLyBBZGQgcmVzb3VyY2VzXHJcbiAgICAgICAgY29uc3QgZXhlcmNpc2VzID0gYXBpLnJvb3QuYWRkUmVzb3VyY2UoXCJleGVyY2lzZXNcIik7XHJcbiAgICAgICAgY29uc3QgZ2VuZXJhdGVFeGVyY2lzZXMgPSBhcGkucm9vdC5hZGRSZXNvdXJjZShcImdlbmVyYXRlX2V4ZXJjaXNlc1wiKTtcclxuICAgICAgICBjb25zdCBhdXRoID0gYXBpLnJvb3QuYWRkUmVzb3VyY2UoXCJhdXRoXCIpO1xyXG4gICAgICAgIGNvbnN0IHNpZ251cCA9IGF1dGguYWRkUmVzb3VyY2UoXCJzaWdudXBcIik7XHJcbiAgICAgICAgY29uc3QgbG9naW4gPSBhdXRoLmFkZFJlc291cmNlKFwibG9naW5cIik7XHJcblxyXG4gICAgICAgIC8vIENvbW1lbnRlZCBvdXQgQ29nbml0byBhdXRob3JpemVyIGFzIGluIG9yaWdpbmFsIFB5dGhvbiBjb2RlXHJcbiAgICAgICAgLy8gY29uc3QgYXV0aG9yaXplciA9IG5ldyBhcGlnYXRld2F5LkNvZ25pdG9Vc2VyUG9vbHNBdXRob3JpemVyKFxyXG4gICAgICAgIC8vICAgdGhpcyxcclxuICAgICAgICAvLyAgICdDb2duaXRvQXV0aG9yaXplcicsXHJcbiAgICAgICAgLy8gICB7XHJcbiAgICAgICAgLy8gICAgIGNvZ25pdG9Vc2VyUG9vbHM6IFt0aGlzLnVzZXJQb29sXSxcclxuICAgICAgICAvLyAgIH1cclxuICAgICAgICAvLyApO1xyXG5cclxuICAgICAgICAvLyBBZGQgbWV0aG9kc1xyXG4gICAgICAgIGV4ZXJjaXNlcy5hZGRNZXRob2QoXHJcbiAgICAgICAgICAgIFwiR0VUXCIsXHJcbiAgICAgICAgICAgIG5ldyBhcGlnYXRld2F5LkxhbWJkYUludGVncmF0aW9uKGxpc3RFeGVyY2lzZXNMYW1iZGEpLFxyXG4gICAgICAgICk7XHJcbiAgICAgICAgLy8gYXV0aG9yaXplcjogYXV0aG9yaXplcixcclxuICAgICAgICAvLyBhdXRob3JpemF0aW9uVHlwZTogYXBpZ2F0ZXdheS5BdXRob3JpemF0aW9uVHlwZS5DT0dOSVRPLFxyXG5cclxuICAgICAgICBnZW5lcmF0ZUV4ZXJjaXNlcy5hZGRNZXRob2QoXHJcbiAgICAgICAgICAgIFwiUE9TVFwiLFxyXG4gICAgICAgICAgICBuZXcgYXBpZ2F0ZXdheS5MYW1iZGFJbnRlZ3JhdGlvbihnZW5lcmF0ZUV4ZXJjaXNlc0xhbWJkYSksXHJcbiAgICAgICAgKTtcclxuICAgICAgICAvLyBhdXRob3JpemVyOiBhdXRob3JpemVyLFxyXG4gICAgICAgIC8vIGF1dGhvcml6YXRpb25UeXBlOiBhcGlnYXRld2F5LkF1dGhvcml6YXRpb25UeXBlLkNPR05JVE8sXHJcblxyXG4gICAgICAgIHNpZ251cC5hZGRNZXRob2QoXHJcbiAgICAgICAgICAgIFwiUE9TVFwiLFxyXG4gICAgICAgICAgICBuZXcgYXBpZ2F0ZXdheS5MYW1iZGFJbnRlZ3JhdGlvbih1c2VyU2lnbnVwTGFtYmRhKSxcclxuICAgICAgICApO1xyXG5cclxuICAgICAgICBsb2dpbi5hZGRNZXRob2QoXCJQT1NUXCIsIG5ldyBhcGlnYXRld2F5LkxhbWJkYUludGVncmF0aW9uKHVzZXJMb2dpbkxhbWJkYSkpO1xyXG4gICAgfVxyXG59XHJcbiJdfQ==