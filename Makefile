run: setup compose bootstrap synth deploy

setup:
	npm i -D aws-cdk-local
	pip install -r requirements.txt

stop:
	docker compose down

compose:
	docker compose up -d

bootstrap:
	cdklocal bootstrap

synth:
	cdklocal synth

deploy:
	cdklocal deploy

list-functions:
	docker exec -it localstack-main awslocal lambda list-functions

list-user-pools:
	docker exec -it localstack-main awslocal cognito-idp list-user-pools --max-results 10

list-users-in-pool:
	docker exec -it localstack-main awslocal cognito-idp list-users --user-pool-id $(pool_id)

open-ui:
	http://webuibucket.s3-website.localhost.localstack.cloud:4566
