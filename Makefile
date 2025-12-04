.PHONY: install build synth deploy bootstrap clean docker-run

include .env
export

run: install build build-frontend build-layers compose bootstrap synth deploy
run-temp: install build build-frontend compose bootstrap synth deploy

run-inside-container: install build build-frontend build-layers bootstrap synth deploy

install:
	npm install

compose:
	docker compose down
	docker compose up -d

stop:
	docker compose down

build:
	npm run build

build-layers:
	rm -rf layers
	mkdir -p layers/python
	pip install -r lambdas/requirements.txt -t layers/python
	cp -rv lambdas/shared layers/python/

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
	docker compose -f docker-compose-local.yml up --build app

serve-web:
	cd web_ui/elearning-frontend && npx ng serve
