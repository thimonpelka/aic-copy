import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
interface ELearningStackProps extends cdk.StackProps {
    isLocal?: boolean;
}
export declare class ELearningStack extends cdk.Stack {
    private userPool;
    private userPoolClient;
    private usersTable;
    private exercisesTable;
    constructor(scope: Construct, id: string, props?: ELearningStackProps);
    private setupDynamoDB;
    private setupWebUI;
    private createLambda;
    private setupCognito;
    private setupLambdas;
}
export {};
