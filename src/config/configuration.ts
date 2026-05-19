export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  strJwt: {
    issuer: process.env.JWT_ISSUER ?? 'https://localhost:7070/',
    audience: process.env.JWT_AUDIENCE ?? 'https://localhost:7070/',
    key: process.env.JWT_KEY ?? "This is a sample secret key - please don't use in production environment.'",
  },
  database: {
    connectionString: process.env.DATABASE_URL ?? '',
  },
  appSettings: {
    smsToken: process.env.SMS_TOKEN ?? '',
    smsServiceUrl: process.env.SMS_SERVICE_URL ?? 'https://api-01.worldsms.vn/',
    enableMicrosoftCheckJwt: process.env.ENABLE_MICROSOFT_CHECK_JWT === 'true',
    azureBlobConnection: process.env.AZURE_BLOB_CONNECTION ?? '',
    azureBlobContainerName: process.env.AZURE_BLOB_CONTAINER_NAME ?? '',
    azureBlobRootFolder: process.env.AZURE_BLOB_ROOT_FOLDER ?? 'uploads',
  },
  microsoftGraph: {
    redirectUri: process.env.MS_REDIRECT_URI ?? '',
    mobileRedirectUri: {
      android: process.env.MS_MOBILE_REDIRECT_URI_ANDROID ?? '',
      ios: process.env.MS_MOBILE_REDIRECT_URI_IOS ?? '',
    },
    clientId: process.env.MS_GRAPH_CLIENT_ID ?? '',
    tenantId: process.env.MS_GRAPH_TENANT_ID ?? '',
    clientSecret: process.env.MS_GRAPH_CLIENT_SECRET ?? '',
    scope: process.env.MS_GRAPH_SCOPE ?? '',
  },
});
