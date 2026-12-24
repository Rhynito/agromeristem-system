# Copia de archivos en Google Drive (opcional)

Cuando está configurado, cada archivo que se sube (comprobantes de nómina, fotos de plantas, facturas) se guarda en el servidor **y** en una carpeta de Google Drive. Si Drive falla, el archivo igual queda en el servidor.

Se usa OAuth con una cuenta de Google normal (las "cuentas de servicio" no pueden guardar en el Drive de una cuenta personal).

1. En <https://console.cloud.google.com> crea un proyecto y activa **Google Drive API**.
2. *APIs y servicios › Pantalla de consentimiento OAuth*: tipo **Externo**, agrega tu correo como usuario de prueba y luego publícala (si se queda en "prueba", el token vence a los 7 días).
3. *Credenciales › Crear credenciales › ID de cliente OAuth › Aplicación web*. En "URI de redireccionamiento autorizados" agrega `https://developers.google.com/oauthplayground`.
4. Abre <https://developers.google.com/oauthplayground>, pulsa ⚙️, marca **Use your own OAuth credentials** y pega el ID y el secreto.
5. En el paso 1 escribe el permiso `https://www.googleapis.com/auth/drive`, autoriza con la cuenta de Google de la empresa y en el paso 2 pulsa **Exchange authorization code for tokens**. Copia el **Refresh token**.
6. Crea en Drive la carpeta donde quieres los archivos y copia su ID (lo que va después de `/folders/` en la dirección).
7. Pon en las variables de entorno:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REFRESH_TOKEN=...
   GOOGLE_DRIVE_FOLDER_ID=...
   ```

El token da acceso al Drive de esa cuenta: guárdalo solo en las variables de entorno del servidor, nunca en el código.
