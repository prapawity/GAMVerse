.PHONY: build test
build:
	bash build.sh

test:
	mkdir -p dist
	xcrun swiftc Sources/OfficeOrigin.swift Tests/OfficeOriginTests.swift -o dist/OfficeOriginTests
	./dist/OfficeOriginTests
