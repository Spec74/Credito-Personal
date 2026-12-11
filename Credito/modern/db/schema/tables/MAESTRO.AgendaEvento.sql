-- Tabla: [MAESTRO].[AgendaEvento]

CREATE TABLE [MAESTRO].[AgendaEvento] (
    [EventoId] int IDENTITY NOT NULL,
    [Titulo] varchar(160) NOT NULL,
    [Notas] varchar(1000) NULL,
    [FechaIni] datetime NOT NULL,
    [FechaFin] datetime NULL,
    [TodoElDia] bit NOT NULL DEFAULT ((0)),
    [RecordatorioMinutos] int NULL,
    [Alcance] varchar(12) NOT NULL,
    [OficinaId] int NULL,
    [UsuarioId] int NOT NULL,
    [Estado] bit NOT NULL DEFAULT ((1)),
    [UsuarioRegId] int NOT NULL,
    [FechaReg] datetime NOT NULL
);

-- Indices
--   INDEX IX_Agenda_Oficina (NONCLUSTERED): [OficinaId], [FechaIni]
--   INDEX IX_Agenda_Usuario (NONCLUSTERED): [UsuarioId], [FechaIni]
--   PRIMARY KEY PK_AgendaEvento (CLUSTERED): [EventoId]
