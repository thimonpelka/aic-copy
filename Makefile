run: install build bootstrap synth deploy

.PHONY: install build synth deploy bootstrap clean docker-run

install:
	npm install

build:
	npm run build

synth:
	npm run synth:local

bootstrap:
	@echo "Setting up AWS credentials for LocalStack..."
	@AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test AWS_DEFAULT_REGION=eu-west-1 npm run bootstrap:local

deploy:
	@echo "Deploying to LocalStack..."
	@AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test AWS_DEFAULT_REGION=eu-west-1 npm run build && npm run deploy:local

clean:
	rm -rf node_modules dist cdk.out

docker-run:
	docker compose up --build app
