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
