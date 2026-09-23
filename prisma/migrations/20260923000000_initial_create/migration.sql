BEGIN TRY

BEGIN TRAN;

-- CreateSchema
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = N'dbo') EXEC sp_executesql N'CREATE SCHEMA [dbo];';

-- CreateTable
CREATE TABLE [dbo].[Sys_Account] (
    [Id] UNIQUEIDENTIFIER NOT NULL,
    [Email] VARCHAR(256) NOT NULL,
    [PasswordHash] NVARCHAR(256) NOT NULL,
    [FullName] NVARCHAR(100) NOT NULL,
    [IsActive] BIT NOT NULL CONSTRAINT [Sys_Account_IsActive_df] DEFAULT 1,
    [PasswordResetTokenHash] VARCHAR(64),
    [PasswordResetTokenExpiresAt] DATETIME2,
    [CreatedDate] DATETIME2 NOT NULL CONSTRAINT [Sys_Account_CreatedDate_df] DEFAULT sysutcdatetime(),
    [CreatedById] UNIQUEIDENTIFIER,
    [CreatedName] NVARCHAR(100),
    [UpdatedDate] DATETIME2,
    [UpdatedById] UNIQUEIDENTIFIER,
    [Updater] NVARCHAR(100),
    [IsDeleted] BIT NOT NULL CONSTRAINT [Sys_Account_IsDeleted_df] DEFAULT 0,
    CONSTRAINT [PK_Sys_Account] PRIMARY KEY CLUSTERED ([Id])
);

-- CreateTable
CREATE TABLE [dbo].[Sys_Role] (
    [Id] UNIQUEIDENTIFIER NOT NULL,
    [Name] NVARCHAR(100) NOT NULL,
    [Description] NVARCHAR(255),
    [RoleType] INT,
    [CreatedDate] DATETIME2 NOT NULL CONSTRAINT [Sys_Role_CreatedDate_df] DEFAULT sysutcdatetime(),
    [CreatedById] UNIQUEIDENTIFIER,
    [CreatedName] NVARCHAR(100),
    [UpdatedDate] DATETIME2,
    [UpdatedById] UNIQUEIDENTIFIER,
    [Updater] NVARCHAR(100),
    [IsDeleted] BIT NOT NULL CONSTRAINT [Sys_Role_IsDeleted_df] DEFAULT 0,
    CONSTRAINT [PK_Sys_Role] PRIMARY KEY CLUSTERED ([Id])
);

-- CreateTable
CREATE TABLE [dbo].[Sys_Activity] (
    [Id] UNIQUEIDENTIFIER NOT NULL,
    [Code] VARCHAR(50) NOT NULL,
    [Name] NVARCHAR(255) NOT NULL,
    [Description] NVARCHAR(500),
    [ApplicationName] NVARCHAR(50),
    [CreatedDate] DATETIME2 NOT NULL CONSTRAINT [Sys_Activity_CreatedDate_df] DEFAULT sysutcdatetime(),
    [CreatedById] UNIQUEIDENTIFIER,
    [CreatedName] NVARCHAR(100),
    [UpdatedDate] DATETIME2,
    [UpdatedById] UNIQUEIDENTIFIER,
    [Updater] NVARCHAR(100),
    [IsDeleted] BIT NOT NULL CONSTRAINT [Sys_Activity_IsDeleted_df] DEFAULT 0,
    CONSTRAINT [PK_Sys_Activity] PRIMARY KEY CLUSTERED ([Id])
);

-- CreateTable
CREATE TABLE [dbo].[Sys_UserRole] (
    [Id] UNIQUEIDENTIFIER NOT NULL,
    [UserId] UNIQUEIDENTIFIER NOT NULL,
    [RoleId] UNIQUEIDENTIFIER NOT NULL,
    [Description] NVARCHAR(255),
    [CreatedDate] DATETIME2 NOT NULL CONSTRAINT [Sys_UserRole_CreatedDate_df] DEFAULT sysutcdatetime(),
    [CreatedById] UNIQUEIDENTIFIER,
    [CreatedName] NVARCHAR(100),
    [UpdatedDate] DATETIME2,
    [UpdatedById] UNIQUEIDENTIFIER,
    [Updater] NVARCHAR(100),
    [IsDeleted] BIT NOT NULL CONSTRAINT [Sys_UserRole_IsDeleted_df] DEFAULT 0,
    CONSTRAINT [PK_Sys_UserRole] PRIMARY KEY CLUSTERED ([Id])
);

-- CreateTable
CREATE TABLE [dbo].[Sys_RoleActivity] (
    [Id] UNIQUEIDENTIFIER NOT NULL,
    [RoleId] UNIQUEIDENTIFIER NOT NULL,
    [ActivityId] UNIQUEIDENTIFIER NOT NULL,
    [C] BIT NOT NULL,
    [R] BIT NOT NULL,
    [U] BIT NOT NULL,
    [D] BIT NOT NULL,
    [Description] NVARCHAR(255),
    [CreatedDate] DATETIME2 NOT NULL CONSTRAINT [Sys_RoleActivity_CreatedDate_df] DEFAULT sysutcdatetime(),
    [CreatedById] UNIQUEIDENTIFIER,
    [CreatedName] NVARCHAR(100),
    [UpdatedDate] DATETIME2,
    [UpdatedById] UNIQUEIDENTIFIER,
    [Updater] NVARCHAR(100),
    [IsDeleted] BIT NOT NULL CONSTRAINT [Sys_RoleActivity_IsDeleted_df] DEFAULT 0,
    CONSTRAINT [PK_Sys_RoleActivity] PRIMARY KEY CLUSTERED ([Id])
);

-- CreateTable
CREATE TABLE [dbo].[Sys_UserActivity] (
    [Id] UNIQUEIDENTIFIER NOT NULL,
    [UserId] UNIQUEIDENTIFIER NOT NULL,
    [ActivityId] UNIQUEIDENTIFIER NOT NULL,
    [C] BIT NOT NULL,
    [R] BIT NOT NULL,
    [U] BIT NOT NULL,
    [D] BIT NOT NULL,
    [Description] NVARCHAR(255),
    [CreatedDate] DATETIME2 NOT NULL CONSTRAINT [Sys_UserActivity_CreatedDate_df] DEFAULT sysutcdatetime(),
    [CreatedById] UNIQUEIDENTIFIER,
    [CreatedName] NVARCHAR(100),
    [UpdatedDate] DATETIME2,
    [UpdatedById] UNIQUEIDENTIFIER,
    [Updater] NVARCHAR(100),
    [IsDeleted] BIT NOT NULL CONSTRAINT [Sys_UserActivity_IsDeleted_df] DEFAULT 0,
    CONSTRAINT [PK_Sys_UserActivity] PRIMARY KEY CLUSTERED ([Id])
);

-- CreateTable
CREATE TABLE [dbo].[Sys_RefreshToken] (
    [Id] UNIQUEIDENTIFIER NOT NULL,
    [UserId] UNIQUEIDENTIFIER NOT NULL,
    [TokenHash] VARCHAR(64) NOT NULL,
    [ExpiresAt] DATETIME2 NOT NULL,
    [RevokedAt] DATETIME2,
    [ReplacedByTokenHash] VARCHAR(64),
    [CreatedDate] DATETIME2 NOT NULL CONSTRAINT [Sys_RefreshToken_CreatedDate_df] DEFAULT sysutcdatetime(),
    [CreatedById] UNIQUEIDENTIFIER,
    [CreatedName] NVARCHAR(100),
    [UpdatedDate] DATETIME2,
    [UpdatedById] UNIQUEIDENTIFIER,
    [Updater] NVARCHAR(100),
    [IsDeleted] BIT NOT NULL CONSTRAINT [Sys_RefreshToken_IsDeleted_df] DEFAULT 0,
    CONSTRAINT [PK_Sys_RefreshToken] PRIMARY KEY CLUSTERED ([Id]),
    CONSTRAINT [IX_Sys_RefreshToken_TokenHash] UNIQUE NONCLUSTERED ([TokenHash])
);

-- CreateTable
CREATE TABLE [dbo].[Sys_LogApi] (
    [Id] BIGINT NOT NULL IDENTITY(1,1),
    [Module] NVARCHAR(100) NOT NULL,
    [TraceId] VARCHAR(100) NOT NULL,
    [Ip] VARCHAR(50),
    [UserId] UNIQUEIDENTIFIER,
    [UserName] NVARCHAR(256),
    [Method] VARCHAR(10) NOT NULL,
    [Url] NVARCHAR(1000) NOT NULL,
    [StatusCode] INT NOT NULL,
    [DurationMs] BIGINT NOT NULL,
    [Request] NVARCHAR(max),
    [Response] NVARCHAR(max),
    [UserAgent] NVARCHAR(500),
    [CreatedDate] DATETIME2 NOT NULL,
    CONSTRAINT [PK_Sys_LogApi] PRIMARY KEY CLUSTERED ([Id])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_Account_CreatedDate] ON [dbo].[Sys_Account]([CreatedDate]);

-- CreateIndex
CREATE UNIQUE NONCLUSTERED INDEX [IX_Sys_Account_Email] ON [dbo].[Sys_Account]([Email]) WHERE ([IsDeleted] = 0);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_Role_CreatedDate] ON [dbo].[Sys_Role]([CreatedDate]);

-- CreateIndex
CREATE UNIQUE NONCLUSTERED INDEX [IX_Sys_Role_Name] ON [dbo].[Sys_Role]([Name]) WHERE ([IsDeleted] = 0);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_Activity_CreatedDate] ON [dbo].[Sys_Activity]([CreatedDate]);

-- CreateIndex
CREATE UNIQUE NONCLUSTERED INDEX [IX_Sys_Activity_Code] ON [dbo].[Sys_Activity]([Code]) WHERE ([IsDeleted] = 0);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_UserRole_CreatedDate] ON [dbo].[Sys_UserRole]([CreatedDate]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_UserRole_RoleId] ON [dbo].[Sys_UserRole]([RoleId]);

-- CreateIndex
CREATE UNIQUE NONCLUSTERED INDEX [IX_Sys_UserRole_UserId_RoleId] ON [dbo].[Sys_UserRole]([UserId], [RoleId]) WHERE ([IsDeleted] = 0);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_RoleActivity_ActivityId] ON [dbo].[Sys_RoleActivity]([ActivityId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_RoleActivity_CreatedDate] ON [dbo].[Sys_RoleActivity]([CreatedDate]);

-- CreateIndex
CREATE UNIQUE NONCLUSTERED INDEX [IX_Sys_RoleActivity_RoleId_ActivityId] ON [dbo].[Sys_RoleActivity]([RoleId], [ActivityId]) WHERE ([IsDeleted] = 0);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_UserActivity_ActivityId] ON [dbo].[Sys_UserActivity]([ActivityId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_UserActivity_CreatedDate] ON [dbo].[Sys_UserActivity]([CreatedDate]);

-- CreateIndex
CREATE UNIQUE NONCLUSTERED INDEX [IX_Sys_UserActivity_UserId_ActivityId] ON [dbo].[Sys_UserActivity]([UserId], [ActivityId]) WHERE ([IsDeleted] = 0);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_RefreshToken_CreatedDate] ON [dbo].[Sys_RefreshToken]([CreatedDate]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_RefreshToken_UserId] ON [dbo].[Sys_RefreshToken]([UserId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_LogApi_CreatedDate] ON [dbo].[Sys_LogApi]([CreatedDate]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_LogApi_StatusCode_CreatedDate] ON [dbo].[Sys_LogApi]([StatusCode], [CreatedDate]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_LogApi_TraceId] ON [dbo].[Sys_LogApi]([TraceId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [IX_Sys_LogApi_UserId_CreatedDate] ON [dbo].[Sys_LogApi]([UserId], [CreatedDate]);

-- AddForeignKey
ALTER TABLE [dbo].[Sys_UserRole] ADD CONSTRAINT [FK_Sys_UserRole_Sys_Account_UserId] FOREIGN KEY ([UserId]) REFERENCES [dbo].[Sys_Account]([Id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Sys_UserRole] ADD CONSTRAINT [FK_Sys_UserRole_Sys_Role_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [dbo].[Sys_Role]([Id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Sys_RoleActivity] ADD CONSTRAINT [FK_Sys_RoleActivity_Sys_Role_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [dbo].[Sys_Role]([Id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Sys_RoleActivity] ADD CONSTRAINT [FK_Sys_RoleActivity_Sys_Activity_ActivityId] FOREIGN KEY ([ActivityId]) REFERENCES [dbo].[Sys_Activity]([Id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Sys_UserActivity] ADD CONSTRAINT [FK_Sys_UserActivity_Sys_Account_UserId] FOREIGN KEY ([UserId]) REFERENCES [dbo].[Sys_Account]([Id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Sys_UserActivity] ADD CONSTRAINT [FK_Sys_UserActivity_Sys_Activity_ActivityId] FOREIGN KEY ([ActivityId]) REFERENCES [dbo].[Sys_Activity]([Id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Sys_RefreshToken] ADD CONSTRAINT [FK_Sys_RefreshToken_Sys_Account_UserId] FOREIGN KEY ([UserId]) REFERENCES [dbo].[Sys_Account]([Id]) ON DELETE CASCADE ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
