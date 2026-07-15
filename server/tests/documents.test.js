import { jest } from "@jest/globals";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_DB = path.join(__dirname, "test.sqlite");

// Point the app at a throwaway database before anything imports db.js.
process.env.DB_PATH = TEST_DB;
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret";

for (const suffix of ["", "-wal", "-shm"]) {
  if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
}

const { default: request } = await import("supertest");
const { default: app } = await import("../src/index.js");

function agentFor(request, app) {
  return request.agent(app);
}

describe("auth + documents + sharing", () => {
  const owner = agentFor(request, app);
  const viewer = agentFor(request, app);
  let documentId;

  afterAll(() => {
    for (const suffix of ["", "-wal", "-shm"]) {
      if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
    }
  });

  test("registers two users", async () => {
    const res1 = await owner
      .post("/api/auth/register")
      .send({ email: "owner@example.com", password: "password123", name: "Owner" });
    expect(res1.status).toBe(201);

    const res2 = await viewer
      .post("/api/auth/register")
      .send({ email: "viewer@example.com", password: "password123", name: "Viewer" });
    expect(res2.status).toBe(201);
  });

  test("rejects registration with a weak password", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "weak@example.com", password: "123", name: "Weak" });
    expect(res.status).toBe(400);
  });

  test("owner creates a document", async () => {
    const res = await owner
      .post("/api/documents")
      .send({ title: "My Notes", content: "<p>Hello <strong>world</strong></p>" });
    expect(res.status).toBe(201);
    expect(res.body.document.title).toBe("My Notes");
    documentId = res.body.document.id;
  });

  test("viewer cannot access the document before it's shared", async () => {
    const res = await viewer.get(`/api/documents/${documentId}`);
    expect(res.status).toBe(403);
  });

  test("owner shares the document with view permission", async () => {
    const res = await owner
      .post(`/api/documents/${documentId}/share`)
      .send({ email: "viewer@example.com", permission: "view" });
    expect(res.status).toBe(201);
    expect(res.body.shares).toHaveLength(1);
  });

  test("viewer can now read but not edit the document", async () => {
    const readRes = await viewer.get(`/api/documents/${documentId}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.role).toBe("view");

    const editRes = await viewer
      .patch(`/api/documents/${documentId}`)
      .send({ title: "Hacked title" });
    expect(editRes.status).toBe(403);
  });

  test("shared documents show up in the viewer's shared list, not owned", async () => {
    const res = await viewer.get("/api/documents");
    expect(res.status).toBe(200);
    expect(res.body.owned).toHaveLength(0);
    expect(res.body.shared).toHaveLength(1);
    expect(res.body.shared[0].id).toBe(documentId);
  });

  test("sanitizes script tags out of document content", async () => {
    const res = await owner
      .patch(`/api/documents/${documentId}`)
      .send({ content: '<p>safe</p><script>alert(1)</script>' });
    expect(res.status).toBe(200);
    expect(res.body.document.content).not.toContain("<script>");
    expect(res.body.document.content).toContain("safe");
  });

  test("upgrading permission to edit lets the viewer save changes", async () => {
    await owner
      .post(`/api/documents/${documentId}/share`)
      .send({ email: "viewer@example.com", permission: "edit" });

    const res = await viewer
      .patch(`/api/documents/${documentId}`)
      .send({ title: "Updated by viewer" });
    expect(res.status).toBe(200);
    expect(res.body.document.title).toBe("Updated by viewer");
  });

  test("only the owner can delete the document", async () => {
    const denied = await viewer.delete(`/api/documents/${documentId}`);
    expect(denied.status).toBe(403);

    const allowed = await owner.delete(`/api/documents/${documentId}`);
    expect(allowed.status).toBe(200);
  });
});
