namespace Credito.Modern.Application.Auth;

public interface IHuellaCredentialStore
{
    Task EnsureSchemaAsync(CancellationToken cancellationToken = default);

    Task SaveAsync(HuellaCredentialNuevo credential, CancellationToken cancellationToken = default);

    Task<HuellaCredentialGuardada?> FindActiveByCredentialIdAsync(
        byte[] credentialId,
        CancellationToken cancellationToken = default);

    Task<int> UpdateSignCountAsync(byte[] credentialId, int signCount, CancellationToken cancellationToken = default);

    Task DeactivateAsync(byte[] credentialId, CancellationToken cancellationToken = default);

    Task SaveChallengeAsync(HuellaRetoNuevo reto, CancellationToken cancellationToken = default);

    Task<HuellaRetoTomado?> TakeChallengeAsync(string ceremonyId, string tipo, CancellationToken cancellationToken = default);
}

public sealed record HuellaRetoNuevo(
    string CeremonyId,
    string Tipo,
    string OptionsJson,
    byte[]? CredentialId,
    int UsuarioId,
    int OficinaId);

public sealed record HuellaRetoTomado(
    string Tipo,
    string OptionsJson,
    byte[]? CredentialId,
    int UsuarioId,
    int OficinaId);

public sealed record HuellaCredentialNuevo(
    int UsuarioId,
    int OficinaId,
    int UsuarioOficinaId,
    byte[] CredentialId,
    byte[] PublicKey,
    int SignCount,
    byte[] UserHandle);

public sealed record HuellaCredentialGuardada(
    int UsuarioId,
    int OficinaId,
    int UsuarioOficinaId,
    byte[] CredentialId,
    byte[] PublicKey,
    int SignCount,
    byte[] UserHandle);
