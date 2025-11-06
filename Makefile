run: setup compose bootstrap synth deploy

setup:
	npm i -D aws-cdk aws-cdk-local
	pip install -r requirements.txt

stop:
	docker compose down

compose:
	docker compose down
	docker compose up -d

bootstrap:
	npx cdklocal bootstrap

synth:
	npx cdklocal synth

deploy:
	npx cdklocal deploy --require-approval never

list-functions:
	docker exec -it localstack-main awslocal lambda list-functions

list-user-pools:
	docker exec -it localstack-main awslocal cognito-idp list-user-pools --max-results 10

list-users-in-pool:
	docker exec -it localstack-main awslocal cognito-idp list-users --user-pool-id $(pool_id)
