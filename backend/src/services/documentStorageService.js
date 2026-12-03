import { BlobServiceClient } from "@azure/storage-blob";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { randomToken } from "../utils/token.js";

const extensionsByMimeType = {
  "application/pdf": ".pdf",
  "image/png": ".png",
  "image/jpeg": ".jpg",
};

let containerClient;
let containerReady;

function getContainerClient() {
  const connectionString = env.AZURE_STORAGE_CONNECTION_STRING.trim();
  const containerName = env.AZURE_CONTAINER_NAME.trim();
  if (!connectionString || !containerName) {
    throw new HttpError(503, "Azure document storage is not configured");
  }

  if (!containerClient) {
    containerClient = BlobServiceClient.fromConnectionString(connectionString).getContainerClient(containerName);
  }
  return containerClient;
}

async function getReadyContainerClient() {
  const container = getContainerClient();
  if (!containerReady) {
    containerReady = container.createIfNotExists().then(() => container).catch((error) => {
      containerReady = null;
      throw error;
    });
  }
  return containerReady;
}

export async function uploadDocumentBlob({ buffer, mimeType }) {
  const container = await getReadyContainerClient();
  const blobName = `${Date.now()}-${randomToken(16)}${extensionsByMimeType[mimeType] || ".bin"}`;
  await container.getBlockBlobClient(blobName).uploadData(buffer, {
    blobHTTPHeaders: { blobContentType: mimeType },
  });
  return blobName;
}

export async function deleteDocumentBlob(blobName) {
  const container = await getReadyContainerClient();
  await container.getBlockBlobClient(blobName).deleteIfExists();
}

export async function downloadDocumentBlob(blobName) {
  try {
    const container = await getReadyContainerClient();
    return await container.getBlobClient(blobName).downloadToBuffer();
  } catch (error) {
    if (error.statusCode === 404 || error.code === "BlobNotFound") {
      throw new HttpError(404, "Document was not found in Azure Blob Storage");
    }
    throw error;
  }
}
