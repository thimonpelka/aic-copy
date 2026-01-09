.PHONY: install build synth deploy bootstrap clean docker-run

include .env
export

run: install build build-frontend build-layers compose bootstrap synth deploy
run-win: install build build-frontend build-layers-win compose bootstrap synth deploy

run-inside-container: install build build-frontend build-layers bootstrap synth deploy

install:
	npm install

compose:
	docker compose -f docker-compose-localstack.yml down
	docker compose -f docker-compose-localstack.yml up -d

stop:
	docker compose -f docker-compose-localstack.yml down

build:
	npm run build

build-layers:
	rm -rf layers
	mkdir -p layers/python
	pip install -r lambdas/requirements.txt -t layers/python
	cp -rv lambdas/shared layers/python/

build-layers-win:
	powershell -NoProfile -Command "if (Test-Path layers) { Remove-Item -Recurse -Force layers }"
	powershell -NoProfile -Command "New-Item -ItemType Directory -Force -Path layers/python"
	pip install -r lambdas/requirements.txt -t layers/python
	powershell -NoProfile -Command "Copy-Item -Recurse lambdas/shared layers/python/"

synth:
	npm run synth:local

bootstrap:
	@echo "Setting up AWS credentials for LocalStack..."
	npm run bootstrap:local

deploy:
	@echo "Deploying to LocalStack..."
	npm run deploy:local

clean:
	rm -rf node_modules dist cdk.out

build-frontend:
	cd web_ui/elearning-frontend && npm i && npx ng build && cd ../../..

docker-run:
	docker compose up --build app

serve-web:
	cd web_ui/elearning-frontend && npx ng serve
