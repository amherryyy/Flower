# {{projectName}}

A small C# console starter targeting .NET 10 LTS. It uses the .NET SDK, NuGet restore, and xUnit.

## Local development

Install the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0), then run:

```sh
dotnet restore Flower.sln --configfile NuGet.Config --locked-mode
dotnet test Flower.sln --configuration Release --no-restore
dotnet format Flower.sln --verify-no-changes
dotnet build Flower.sln --configuration Release --warnaserror
dotnet run --no-build --configuration Release --project FlowerApp.csproj
```

The app prints `Hello from Flower`. Flower declares the test, build, and format checks in `.flower/verification.json` for `flower verify`.
