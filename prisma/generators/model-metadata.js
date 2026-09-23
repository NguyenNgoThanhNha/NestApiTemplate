#!/usr/bin/env node
/**
 * Prisma generator nhỏ: sinh `src/generated/model-metadata.ts` từ DMMF mỗi lần `prisma generate`.
 *
 * Audit + soft-delete extension (src/persistence/extensions) cần biết:
 * - model nào có cột BaseEntity (createdDate... isDeleted) → tự điền audit / xóa mềm / lọc isDeleted
 * - relation nào là danh sách (to-many) → thêm `where: { isDeleted: false }` khi include/select/_count
 * Prisma Client không export DMMF lúc runtime nên sinh ra file tĩnh (tương đương EF model metadata).
 */
const fs = require('node:fs');
const path = require('node:path');
const { generatorHandler } = require('@prisma/generator-helper');

const AUDIT_FIELDS = ['createdDate', 'createdById', 'createdName', 'updatedDate', 'updatedById', 'updater'];

generatorHandler({
  onManifest: () => ({ prettyName: 'Model metadata (audit + soft delete)', defaultOutput: '../src/generated/model-metadata.ts' }),
  onGenerate: async (options) => {
    const models = {};
    for (const model of options.dmmf.datamodel.models) {
      const scalars = model.fields.filter((f) => f.kind === 'scalar').map((f) => f.name);
      const relations = {};
      for (const f of model.fields.filter((x) => x.kind === 'object')) {
        // Khóa nối: phía to-one có relationFromFields; phía to-many lấy từ relation đối diện (đảo chiều).
        let fields = f.relationFromFields ?? [];
        let references = f.relationToFields ?? [];
        if (fields.length === 0) {
          const target = options.dmmf.datamodel.models.find((m) => m.name === f.type);
          const opposite = target?.fields.find((x) => x.relationName === f.relationName && x !== f);
          fields = opposite?.relationToFields ?? [];
          references = opposite?.relationFromFields ?? [];
        }
        relations[f.name] = { model: f.type, isList: f.isList, fields, references };
      }
      models[model.name] = {
        audited: AUDIT_FIELDS.every((a) => scalars.includes(a)),
        softDelete: scalars.includes('isDeleted'),
        relations,
      };
    }

    const output = options.generator.output.value;
    const content =
      '/* eslint-disable */\n' +
      '// Sinh tự động bởi prisma/generators/model-metadata.js — KHÔNG sửa tay (chạy `npx prisma generate`).\n\n' +
      'export interface RelationMetadata {\n  model: string;\n  isList: boolean;\n' +
      '  /** Cột của model hiện tại dùng để nối. */\n  fields: string[];\n' +
      '  /** Cột tương ứng ở model đích. */\n  references: string[];\n}\n\n' +
      'export interface ModelMetadata {\n  audited: boolean;\n  softDelete: boolean;\n  relations: Record<string, RelationMetadata>;\n}\n\n' +
      `export const MODEL_METADATA: Record<string, ModelMetadata> = ${JSON.stringify(models, null, 2)};\n`;
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, content, 'utf8');
  },
});
