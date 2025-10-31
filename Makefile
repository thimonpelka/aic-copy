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

all: setup compose bootstrap synth deploy
