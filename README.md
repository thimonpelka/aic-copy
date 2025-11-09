# Provide a readme as instructed in the assignment.

## Technologies used

- LocalStack
- Angular Frontend

## Requirements

#### Python

https://www.python.org/downloads/

#### Docker

Download under https://www.docker.com/

You can also validate the docker-compose.yml file using the [localstack cli](https://docs.localstack.cloud/aws/getting-started/installation/#docker-compose) and `localstack config validate`

#### NPM

Npm is used to install the necessary aws/cdk cli tools. It can be downloaded under https://www.npmjs.com/

## Running the Application

The Application is designed to be started with only one command. To achieve this we use a [Makefile](https://www.c-howto.de/tutorial/makefiles/).

However, since this application requires the LocalStack Pro Version you need to provide your correct credentials in a .env file. This can be done by copying the .env.example file and adjusting the environment variables correctly.

You can then run the application using `make run`.

## Useful commands

* `make run`                                starts the program
* `make list-functions`                     lists all deployed lambda functions
* `make list-user-pools`                    lists all deployed lambda functions
* `make list-users-in-pool pool_id=*id*`    list all users in a given pool

## Extended commands

### Create new user:

docker exec -it localstack-main awslocal cognito-idp admin-create-user \
  --user-pool-id <your-user-pool-id> \
  --username test@example.com

### Authenticate:

docker exec -it localstack-main awslocal cognito-idp initiate-auth \
  --auth-flow USER_PASSWORD_AUTH \
  --client-id <your-client-id> \
  --auth-parameters USERNAME=test@example.com,PASSWORD=YourPassword123!

