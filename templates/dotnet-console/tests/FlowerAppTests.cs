using Xunit;

public sealed class FlowerAppTests
{
    [Fact]
    public void Greeting_returns_the_expected_message()
    {
        Assert.Equal("Hello from Flower", FlowerApp.Greeting());
    }
}
