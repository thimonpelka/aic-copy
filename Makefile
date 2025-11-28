.PHONY: install build synth deploy bootstrap clean docker-run

include .env
export

run: install build build-frontend compose bootstrap synth deploy

run-inside-container: install build build-frontend bootstrap synth deploy

install:
	npm install

compose:
	docker compose down
	docker compose up -d

stop:
	docker compose down

build:
	npm run build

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
	cd web_ui/elearning-frontend && npm i && npx ng build

docker-run:
	docker compose -f docker-compose-local.yml up --build app

serve-web:
	cd web_ui/elearning-frontend && npx ng serve
