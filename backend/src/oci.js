// Thin wrapper around oci-objectstorage for the two operations we need:
//   - createUploadPar(objectKey): returns a short-lived PUT-only Pre-Authenticated Request
//   - deleteObject(objectKey): removes the object from the bucket
//
// Auth uses SimpleAuthenticationDetailsProvider so we can pass everything via env vars
// (no ~/.oci/config file inside the container).

const fs = require('fs');
const common = require('oci-common');
const objectstorage = require('oci-objectstorage');

const {
  OCI_NAMESPACE,
  OCI_BUCKET,
  OCI_REGION,
  OCI_TENANCY_OCID,
  OCI_USER_OCID,
  OCI_FINGERPRINT,
  OCI_PRIVATE_KEY_PATH,
} = process.env;

let _client = null;

function getClient() {
  if (_client) return _client;

  const privateKey = fs.readFileSync(OCI_PRIVATE_KEY_PATH, 'utf8');

  const provider = new common.SimpleAuthenticationDetailsProvider(
    OCI_TENANCY_OCID,
    OCI_USER_OCID,
    OCI_FINGERPRINT,
    privateKey,
    null, // passphrase
    common.Region.fromRegionId(OCI_REGION),
  );

  _client = new objectstorage.ObjectStorageClient({ authenticationDetailsProvider: provider });
  return _client;
}

// Create a PUT-only PAR scoped to one object, valid for ~15 minutes.
async function createUploadPar(objectKey) {
  const client = getClient();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  const resp = await client.createPreauthenticatedRequest({
    namespaceName: OCI_NAMESPACE,
    bucketName: OCI_BUCKET,
    createPreauthenticatedRequestDetails: {
      name: `upload-${objectKey}-${Date.now()}`,
      objectName: objectKey,
      accessType:
        objectstorage.models.CreatePreauthenticatedRequestDetails.AccessType.ObjectWrite,
      timeExpires: expiresAt,
    },
  });

  // The SDK returns accessUri as a path; prefix the region host.
  const par = resp.preauthenticatedRequest;
  const uploadUrl = `https://objectstorage.${OCI_REGION}.oraclecloud.com${par.accessUri}`;
  return { uploadUrl, expiresAt };
}

async function deleteObject(objectKey) {
  const client = getClient();
  try {
    await client.deleteObject({
      namespaceName: OCI_NAMESPACE,
      bucketName: OCI_BUCKET,
      objectName: objectKey,
    });
  } catch (err) {
    // 404 means the object is already gone — treat as success.
    if (err && (err.statusCode === 404 || err.serviceCode === 'ObjectNotFound')) {
      return;
    }
    throw err;
  }
}

module.exports = { createUploadPar, deleteObject };
