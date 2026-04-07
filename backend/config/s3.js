// config/s3.js — AWS S3 client setup
const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
require('dotenv').config();

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId:     process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

/**
 * Upload a buffer/stream to S3
 * @param {Buffer} fileBuffer  - file data
 * @param {string} fileName    - S3 object key (e.g. reports/patient_1_report.pdf)
 * @param {string} mimeType    - e.g. application/pdf, image/jpeg
 * @returns {string} public S3 URL
 */
async function uploadToS3(fileBuffer, fileName, mimeType) {
  const params = {
    Bucket:      process.env.S3_BUCKET_NAME,
    Key:         fileName,
    Body:        fileBuffer,
    ContentType: mimeType
    // Remove ACL: 'public-read' if bucket blocks public ACLs
    // Use pre-signed URLs instead (see generateSignedUrl below)
  };

  await s3Client.send(new PutObjectCommand(params));

  // Return the object URL (public bucket) or generate a signed URL
  return `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`;
}

/**
 * Generate a temporary pre-signed URL (valid 1 hour)
 * Use this if the bucket is NOT public
 */
async function generateSignedUrl(s3Key) {
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME,
    Key:    s3Key
  });
  return await getSignedUrl(s3Client, command, { expiresIn: 3600 });
}

module.exports = { s3Client, uploadToS3, generateSignedUrl };
