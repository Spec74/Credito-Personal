namespace Credito.Modern.Api.Auth;

public sealed class WebAuthnOptions
{
    public const string SectionName = "WebAuthn";

    public string ServerDomain { get; set; } = "localhost";

    public string ServerName { get; set; } = "CrediConfiable";

    public string[] Origins { get; set; } = [];
}
