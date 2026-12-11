-- Tabla: [MAESTRO].[AgendaDescarte]

CREATE TABLE [MAESTRO].[AgendaDescarte] (
    [EventoId] int NOT NULL,
    [UsuarioId] int NOT NULL,
    [FechaReg] datetime NOT NULL
);

-- Indices
--   PRIMARY KEY PK_AgendaDescarte (CLUSTERED): [EventoId], [UsuarioId]
