/* eslint-disable */
// Sinh tự động bởi prisma/generators/model-metadata.js — KHÔNG sửa tay (chạy `npx prisma generate`).

export interface RelationMetadata {
  model: string;
  isList: boolean;
  /** Cột của model hiện tại dùng để nối. */
  fields: string[];
  /** Cột tương ứng ở model đích. */
  references: string[];
}

export interface ModelMetadata {
  audited: boolean;
  softDelete: boolean;
  relations: Record<string, RelationMetadata>;
}

export const MODEL_METADATA: Record<string, ModelMetadata> = {
  "SysAccount": {
    "audited": true,
    "softDelete": true,
    "relations": {
      "userRoles": {
        "model": "SysUserRole",
        "isList": true,
        "fields": [
          "id"
        ],
        "references": [
          "userId"
        ]
      },
      "userActivities": {
        "model": "SysUserActivity",
        "isList": true,
        "fields": [
          "id"
        ],
        "references": [
          "userId"
        ]
      },
      "refreshTokens": {
        "model": "SysRefreshToken",
        "isList": true,
        "fields": [
          "id"
        ],
        "references": [
          "userId"
        ]
      }
    }
  },
  "SysRole": {
    "audited": true,
    "softDelete": true,
    "relations": {
      "userRoles": {
        "model": "SysUserRole",
        "isList": true,
        "fields": [
          "id"
        ],
        "references": [
          "roleId"
        ]
      },
      "roleActivities": {
        "model": "SysRoleActivity",
        "isList": true,
        "fields": [
          "id"
        ],
        "references": [
          "roleId"
        ]
      }
    }
  },
  "SysActivity": {
    "audited": true,
    "softDelete": true,
    "relations": {
      "roleActivities": {
        "model": "SysRoleActivity",
        "isList": true,
        "fields": [
          "id"
        ],
        "references": [
          "activityId"
        ]
      },
      "userActivities": {
        "model": "SysUserActivity",
        "isList": true,
        "fields": [
          "id"
        ],
        "references": [
          "activityId"
        ]
      }
    }
  },
  "SysUserRole": {
    "audited": true,
    "softDelete": true,
    "relations": {
      "user": {
        "model": "SysAccount",
        "isList": false,
        "fields": [
          "userId"
        ],
        "references": [
          "id"
        ]
      },
      "role": {
        "model": "SysRole",
        "isList": false,
        "fields": [
          "roleId"
        ],
        "references": [
          "id"
        ]
      }
    }
  },
  "SysRoleActivity": {
    "audited": true,
    "softDelete": true,
    "relations": {
      "role": {
        "model": "SysRole",
        "isList": false,
        "fields": [
          "roleId"
        ],
        "references": [
          "id"
        ]
      },
      "activity": {
        "model": "SysActivity",
        "isList": false,
        "fields": [
          "activityId"
        ],
        "references": [
          "id"
        ]
      }
    }
  },
  "SysUserActivity": {
    "audited": true,
    "softDelete": true,
    "relations": {
      "user": {
        "model": "SysAccount",
        "isList": false,
        "fields": [
          "userId"
        ],
        "references": [
          "id"
        ]
      },
      "activity": {
        "model": "SysActivity",
        "isList": false,
        "fields": [
          "activityId"
        ],
        "references": [
          "id"
        ]
      }
    }
  },
  "SysRefreshToken": {
    "audited": true,
    "softDelete": true,
    "relations": {
      "user": {
        "model": "SysAccount",
        "isList": false,
        "fields": [
          "userId"
        ],
        "references": [
          "id"
        ]
      }
    }
  },
  "SysLogApi": {
    "audited": false,
    "softDelete": false,
    "relations": {}
  }
};
