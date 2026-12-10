namespace Infrastructure.CurrencyRatesService;

public sealed class CurrencyExchangeOptions
{
    public bool UseDemoFallback { get; set; }
    public string? ApiKey { get; set; }
    public string BaseUrl { get; set; } = "https://api.exchangeratesapi.io/v1/";
    public TimeSpan RefreshInterval { get; set; } = TimeSpan.FromHours(6);
    public TimeSpan MaxDataAge { get; set; } = TimeSpan.FromHours(12);
    public IList<string> BaseCurrencies { get; set; } = new List<string> { "EUR", "USD" };
}
