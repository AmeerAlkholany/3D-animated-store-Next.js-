/**
 * The OpenAPI 3.1 description of this API, served at GET /api/openapi.
 *
 * It is written by hand rather than generated so that the description can say
 * what an operation *means* — which errors it can return, who may call it — and
 * stays readable in a diff.
 */

type JsonSchema = Record<string, unknown>;

type OperationSpec = {
  tag: string;
  summary: string;
  description?: string;
  /** "user" requires a session; "admin" additionally requires the admin role. */
  auth?: "user" | "admin";
  params?: Record<string, { in: "path" | "query"; schema: JsonSchema; description?: string; required?: boolean }>;
  body?: JsonSchema;
  success?: { status?: number; description?: string; schema?: JsonSchema };
  /** Extra error statuses this operation can return beyond the standard ones. */
  errors?: number[];
};

type OperationKey = "get" | "post" | "patch" | "delete";
type PathOperations = Partial<Record<OperationKey, OperationSpec>>;

const S = (name: string): JsonSchema => ({ $ref: `#/components/schemas/${name}` });

const content = (schema: JsonSchema) => ({ "application/json": { schema } });

const envelope = (data: JsonSchema, withMeta = false): JsonSchema => ({
  type: "object",
  required: withMeta ? ["data", "meta"] : ["data"],
  properties: {
    data,
    ...(withMeta ? { meta: S("PaginationMeta") } : {}),
  },
});

const list = (item: JsonSchema): JsonSchema => ({ type: "array", items: item });

const ERROR_DESCRIPTIONS: Record<number, string> = {
  400: "The body was not valid JSON.",
  401: "No session, or the session expired.",
  403: "Signed in, but not allowed to do this.",
  404: "The resource does not exist, or belongs to somebody else.",
  409: "The request conflicts with the current state (duplicate, stock, or foreign key).",
  422: "One or more fields failed validation.",
  429: "Too many requests; see the Retry-After header.",
  500: "Unexpected server error. The request id in the body identifies it in the logs.",
  503: "A feature this endpoint needs is not configured on the server.",
};

const schemas: Record<string, JsonSchema> = {
  Error: {
    type: "object",
    required: ["error", "requestId"],
    properties: {
      error: {
        type: "object",
        required: ["code", "message"],
        properties: {
          code: {
            type: "string",
            enum: [
              "BAD_REQUEST",
              "VALIDATION_ERROR",
              "UNAUTHENTICATED",
              "FORBIDDEN",
              "NOT_FOUND",
              "CONFLICT",
              "UNPROCESSABLE_ENTITY",
              "PAYLOAD_TOO_LARGE",
              "UNSUPPORTED_MEDIA_TYPE",
              "RATE_LIMITED",
              "SERVICE_UNAVAILABLE",
              "INTERNAL_ERROR",
            ],
          },
          message: { type: "string" },
          details: { description: "Field issues, stock numbers, or other context." },
        },
      },
      requestId: { type: "string" },
    },
  },
  PaginationMeta: {
    type: "object",
    required: ["page", "limit", "total", "totalPages", "hasMore"],
    properties: {
      page: { type: "integer", minimum: 1 },
      limit: { type: "integer", minimum: 1, maximum: 100 },
      total: { type: "integer" },
      totalPages: { type: "integer" },
      hasMore: { type: "boolean" },
    },
  },
  Health: {
    type: "object",
    properties: {
      status: { type: "string", enum: ["ok", "degraded"] },
      uptimeSeconds: { type: "integer" },
      checks: {
        type: "object",
        properties: {
          database: { type: "string", enum: ["ok", "unavailable"] },
          auth: { type: "string", enum: ["configured", "missing"] },
        },
      },
    },
  },
  User: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      email: { type: "string", format: "email" },
      fullName: { type: "string" },
      phone: { type: "string", nullable: true },
      emailVerifiedAt: { type: "string", format: "date-time", nullable: true },
      createdAt: { type: "string", format: "date-time" },
      roles: { type: "array", items: { type: "string", enum: ["customer", "admin"] } },
    },
  },
  Session: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      createdAt: { type: "string", format: "date-time" },
      lastUsedAt: { type: "string", format: "date-time", nullable: true },
      expiresAt: { type: "string", format: "date-time" },
      userAgent: { type: "string", nullable: true },
      ipAddress: { type: "string", nullable: true },
      current: { type: "boolean", description: "True for the session making this request." },
    },
  },
  CategoryRef: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      slug: { type: "string" },
      name: { type: "string" },
    },
  },
  CategoryNode: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      slug: { type: "string" },
      name: { type: "string" },
      sortOrder: { type: "integer" },
      productCount: { type: "integer", description: "Active products only." },
      children: { type: "array", items: S("CategoryNode") },
    },
  },
  ProductImage: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      url: { type: "string" },
      altText: { type: "string", nullable: true },
      position: { type: "integer" },
    },
  },
  VariantAttribute: {
    type: "object",
    properties: {
      name: { type: "string", example: "Size" },
      value: { type: "string", example: "48R" },
      position: { type: "integer" },
    },
  },
  Variant: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      sku: { type: "string" },
      priceCents: { type: "integer", description: "Integer minor units." },
      compareAtCents: { type: "integer", nullable: true },
      stockQuantity: { type: "integer" },
      inStock: { type: "boolean" },
      isActive: { type: "boolean" },
      weightGrams: { type: "integer", nullable: true },
      attributes: { type: "array", items: S("VariantAttribute") },
    },
  },
  ProductSummary: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      slug: { type: "string" },
      title: { type: "string" },
      status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] },
      basePriceCents: { type: "integer" },
      currency: { type: "string", example: "EUR" },
      publishedAt: { type: "string", format: "date-time", nullable: true },
      category: { ...S("CategoryRef"), nullable: true },
      image: {
        type: "object",
        nullable: true,
        properties: { url: { type: "string" }, altText: { type: "string", nullable: true } },
      },
      variants: { type: "array", items: S("Variant"), description: "Active variants only." },
      inStock: { type: "boolean" },
    },
  },
  ProductDetail: {
    allOf: [
      S("ProductSummary"),
      {
        type: "object",
        properties: {
          description: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          images: { type: "array", items: S("ProductImage") },
          rating: {
            type: "object",
            properties: {
              average: { type: "number", nullable: true, description: "Approved reviews only, one decimal." },
              count: { type: "integer" },
            },
          },
        },
      },
    ],
  },
  Review: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      productId: { type: "string", format: "uuid" },
      rating: { type: "integer", minimum: 1, maximum: 5 },
      title: { type: "string", nullable: true },
      body: { type: "string" },
      status: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] },
      createdAt: { type: "string", format: "date-time" },
      author: {
        type: "object",
        nullable: true,
        properties: { displayName: { type: "string", example: "Marie L." } },
      },
    },
  },
  Address: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      label: { type: "string", nullable: true },
      recipient: { type: "string" },
      line1: { type: "string" },
      line2: { type: "string", nullable: true },
      city: { type: "string" },
      region: { type: "string", nullable: true },
      postalCode: { type: "string" },
      countryCode: { type: "string", example: "PT" },
      isDefaultShipping: { type: "boolean" },
      isDefaultBilling: { type: "boolean" },
      createdAt: { type: "string", format: "date-time" },
    },
  },
  AddressInput: {
    type: "object",
    required: ["recipient", "line1", "city", "postalCode", "countryCode"],
    properties: {
      label: { type: "string", nullable: true },
      recipient: { type: "string" },
      line1: { type: "string" },
      line2: { type: "string", nullable: true },
      city: { type: "string" },
      region: { type: "string", nullable: true },
      postalCode: { type: "string" },
      countryCode: { type: "string", minLength: 2, maxLength: 2 },
    },
  },
  AddressCreateInput: {
    allOf: [
      S("AddressInput"),
      {
        type: "object",
        properties: { isDefaultShipping: { type: "boolean" }, isDefaultBilling: { type: "boolean" } },
      },
    ],
  },
  CartLine: {
    type: "object",
    properties: {
      variantId: { type: "string", format: "uuid" },
      sku: { type: "string" },
      quantity: { type: "integer", minimum: 1, maximum: 9 },
      unitPriceCents: { type: "integer" },
      lineTotalCents: { type: "integer" },
      compareAtCents: { type: "integer", nullable: true },
      currency: { type: "string" },
      available: { type: "boolean", description: "False once the piece or variant is withdrawn." },
      inStock: { type: "boolean", description: "Stock covers the quantity in the cart." },
      availableQuantity: { type: "integer" },
      product: {
        type: "object",
        properties: {
          slug: { type: "string" },
          title: { type: "string" },
          image: {
            type: "object",
            nullable: true,
            properties: { url: { type: "string" }, altText: { type: "string", nullable: true } },
          },
        },
      },
      attributes: { type: "array", items: S("VariantAttribute") },
    },
  },
  Cart: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid", nullable: true, description: "Null until the first item is added." },
      lines: { type: "array", items: S("CartLine") },
      itemCount: { type: "integer", description: "Sum of line quantities." },
      subtotalCents: { type: "integer", description: "Available lines only." },
      currency: { type: "string", nullable: true },
    },
  },
  OrderAddress: {
    type: "object",
    properties: {
      kind: { type: "string", enum: ["SHIPPING", "BILLING"] },
      recipient: { type: "string" },
      line1: { type: "string" },
      line2: { type: "string", nullable: true },
      city: { type: "string" },
      region: { type: "string", nullable: true },
      postalCode: { type: "string" },
      countryCode: { type: "string" },
    },
  },
  OrderItem: {
    type: "object",
    properties: {
      id: { type: "string", description: "Sequence number, as a string." },
      variantId: { type: "string", format: "uuid", nullable: true },
      sku: { type: "string" },
      title: { type: "string", description: "Snapshot at the time of purchase." },
      attributes: { type: "string", example: "Size 48R / Navy" },
      quantity: { type: "integer" },
      unitPriceCents: { type: "integer" },
      lineTotalCents: { type: "integer" },
    },
  },
  Payment: {
    type: "object",
    description: "Read-only here: payments are recorded by the provider integration.",
    properties: {
      id: { type: "string", format: "uuid" },
      provider: { type: "string", example: "stripe" },
      status: {
        type: "string",
        enum: ["REQUIRES_PAYMENT", "AUTHORIZED", "CAPTURED", "FAILED", "REFUNDED"],
      },
      amountCents: { type: "integer" },
      currency: { type: "string" },
      paidAt: { type: "string", format: "date-time", nullable: true },
    },
  },
  Shipment: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      carrier: { type: "string" },
      trackingNumber: { type: "string", nullable: true },
      status: {
        type: "string",
        enum: ["PENDING", "SHIPPED", "IN_TRANSIT", "DELIVERED", "RETURNED"],
      },
      shippedAt: { type: "string", format: "date-time", nullable: true },
      deliveredAt: { type: "string", format: "date-time", nullable: true },
      createdAt: { type: "string", format: "date-time" },
    },
  },
  OrderSummary: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      orderNumber: { type: "string", example: "VS-LQX8Z1-4F2A9C" },
      userId: { type: "string", format: "uuid", nullable: true },
      email: { type: "string" },
      status: {
        type: "string",
        enum: ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"],
      },
      currency: { type: "string" },
      totalCents: { type: "integer" },
      placedAt: { type: "string", format: "date-time" },
    },
  },
  Order: {
    allOf: [
      S("OrderSummary"),
      {
        type: "object",
        properties: {
          subtotalCents: { type: "integer" },
          discountCents: { type: "integer" },
          shippingCents: { type: "integer" },
          taxCents: { type: "integer" },
          updatedAt: { type: "string", format: "date-time" },
          couponCode: { type: "string", nullable: true },
          addresses: { type: "array", items: S("OrderAddress") },
          items: { type: "array", items: S("OrderItem") },
          shipments: { type: "array", items: S("Shipment") },
          payments: { type: "array", items: S("Payment") },
        },
      },
    ],
  },
  Coupon: {
    type: "object",
    properties: {
      id: { type: "string", format: "uuid" },
      code: { type: "string" },
      kind: { type: "string", enum: ["PERCENT", "FIXED"] },
      value: { type: "integer", description: "Basis points for PERCENT (1250 = 12.5%), cents for FIXED." },
      minSubtotalCents: { type: "integer" },
      maxDiscountCents: { type: "integer", nullable: true },
      usageLimit: { type: "integer", nullable: true },
      timesUsed: { type: "integer" },
      startsAt: { type: "string", format: "date-time" },
      endsAt: { type: "string", format: "date-time", nullable: true },
      isActive: { type: "boolean" },
      createdAt: { type: "string", format: "date-time" },
    },
  },
  RegisterInput: {
    type: "object",
    required: ["email", "password", "fullName"],
    properties: {
      email: { type: "string", format: "email" },
      password: { type: "string", minLength: 10, maxLength: 200 },
      fullName: { type: "string" },
      phone: { type: "string", nullable: true },
    },
  },
  LoginInput: {
    type: "object",
    required: ["email", "password"],
    properties: { email: { type: "string", format: "email" }, password: { type: "string" } },
  },
  ChangePasswordInput: {
    type: "object",
    required: ["currentPassword", "newPassword"],
    properties: {
      currentPassword: { type: "string" },
      newPassword: { type: "string", minLength: 10, maxLength: 200 },
    },
  },
  CartItemAddInput: {
    type: "object",
    required: ["variantId"],
    properties: {
      variantId: { type: "string", format: "uuid" },
      quantity: { type: "integer", minimum: 1, maximum: 9, default: 1 },
    },
  },
  CartItemUpdateInput: {
    type: "object",
    required: ["quantity"],
    properties: { quantity: { type: "integer", minimum: 1, maximum: 9 } },
  },
  ReviewCreateInput: {
    type: "object",
    required: ["rating", "body"],
    properties: {
      rating: { type: "integer", minimum: 1, maximum: 5 },
      title: { type: "string", nullable: true },
      body: { type: "string", minLength: 10, maxLength: 5000 },
    },
  },
  ReviewUpdateInput: {
    type: "object",
    properties: {
      rating: { type: "integer", minimum: 1, maximum: 5 },
      title: { type: "string", nullable: true },
      body: { type: "string", minLength: 10, maxLength: 5000 },
    },
  },
  CheckoutInput: {
    type: "object",
    description:
      "Provide exactly one shipping address form: shippingAddressId (signed-in) or shippingAddress. Billing falls back to shipping.",
    properties: {
      email: { type: "string", format: "email", description: "Required for guests; ignored when signed in." },
      shippingAddressId: { type: "string", format: "uuid" },
      shippingAddress: S("AddressInput"),
      billingAddressId: { type: "string", format: "uuid" },
      billingAddress: S("AddressInput"),
      couponCode: { type: "string" },
    },
  },
  OrderStatusInput: {
    type: "object",
    required: ["status"],
    properties: {
      status: {
        type: "string",
        enum: ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"],
      },
    },
  },
  ShipmentCreateInput: {
    type: "object",
    required: ["carrier"],
    properties: {
      carrier: { type: "string" },
      trackingNumber: { type: "string", nullable: true },
      status: { type: "string", enum: ["PENDING", "SHIPPED", "IN_TRANSIT", "DELIVERED", "RETURNED"] },
    },
  },
  ShipmentUpdateInput: {
    type: "object",
    properties: {
      status: { type: "string", enum: ["PENDING", "SHIPPED", "IN_TRANSIT", "DELIVERED", "RETURNED"] },
      trackingNumber: { type: "string", nullable: true },
    },
  },
  VariantCreateInput: {
    type: "object",
    required: ["sku", "priceCents"],
    properties: {
      sku: { type: "string" },
      priceCents: { type: "integer", minimum: 0 },
      compareAtCents: { type: "integer", nullable: true },
      stockQuantity: { type: "integer", minimum: 0, default: 0 },
      weightGrams: { type: "integer", nullable: true },
      isActive: { type: "boolean", default: true },
      attributes: { type: "array", items: S("VariantAttribute") },
    },
  },
  VariantUpdateInput: {
    type: "object",
    description: "Stock is not writable here; use POST /api/admin/variants/{id}/inventory.",
    properties: {
      sku: { type: "string" },
      priceCents: { type: "integer", minimum: 0 },
      compareAtCents: { type: "integer", nullable: true },
      weightGrams: { type: "integer", nullable: true },
      isActive: { type: "boolean" },
      attributes: { type: "array", items: S("VariantAttribute") },
    },
  },
  InventoryAdjustInput: {
    type: "object",
    required: ["delta", "reason"],
    properties: {
      delta: { type: "integer", description: "Signed change; negative removes stock." },
      reason: { type: "string", enum: ["PURCHASE", "RETURN", "ADJUSTMENT", "RESTOCK"] },
      note: { type: "string", nullable: true },
    },
  },
  ProductCreateInput: {
    type: "object",
    required: ["slug", "title", "basePriceCents", "variants"],
    properties: {
      slug: { type: "string", example: "arc-desk-lamp" },
      title: { type: "string" },
      categoryId: { type: "string", format: "uuid", nullable: true },
      description: { type: "string" },
      status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"], default: "DRAFT" },
      basePriceCents: { type: "integer", minimum: 0 },
      currency: { type: "string", default: "EUR" },
      images: { type: "array", items: S("ProductImage") },
      variants: { type: "array", minItems: 1, items: S("VariantCreateInput") },
    },
  },
  ProductUpdateInput: {
    type: "object",
    properties: {
      slug: { type: "string" },
      title: { type: "string" },
      categoryId: { type: "string", format: "uuid", nullable: true },
      description: { type: "string" },
      status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] },
      basePriceCents: { type: "integer", minimum: 0 },
      currency: { type: "string" },
      images: { type: "array", items: S("ProductImage"), description: "Replaces the whole image set." },
    },
  },
  CategoryCreateInput: {
    type: "object",
    required: ["slug", "name"],
    properties: {
      slug: { type: "string" },
      name: { type: "string" },
      parentId: { type: "string", format: "uuid", nullable: true },
      sortOrder: { type: "integer", default: 0 },
    },
  },
  CategoryUpdateInput: {
    type: "object",
    properties: {
      slug: { type: "string" },
      name: { type: "string" },
      parentId: { type: "string", format: "uuid", nullable: true },
      sortOrder: { type: "integer" },
    },
  },
  CouponCreateInput: {
    type: "object",
    required: ["code", "kind", "value"],
    properties: {
      code: { type: "string" },
      kind: { type: "string", enum: ["PERCENT", "FIXED"] },
      value: { type: "integer", minimum: 1, description: "Basis points for PERCENT, cents for FIXED." },
      minSubtotalCents: { type: "integer", minimum: 0 },
      maxDiscountCents: { type: "integer", nullable: true },
      usageLimit: { type: "integer", nullable: true },
      startsAt: { type: "string", format: "date-time" },
      endsAt: { type: "string", format: "date-time", nullable: true },
      isActive: { type: "boolean", default: true },
    },
  },
  CouponUpdateInput: {
    type: "object",
    properties: {
      isActive: { type: "boolean" },
      endsAt: { type: "string", format: "date-time", nullable: true },
      usageLimit: { type: "integer", nullable: true },
      maxDiscountCents: { type: "integer", nullable: true },
    },
  },
  WishlistAddInput: {
    type: "object",
    required: ["productId"],
    properties: { productId: { type: "string", format: "uuid" } },
  },
};

const pageParams: Record<string, { in: "query"; schema: JsonSchema }> = {
  page: { in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
  limit: { in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
};

const idParam = (name = "id") => ({
  [name]: { in: "path" as const, schema: { type: "string", format: "uuid" } },
});

const PATHS: Record<string, PathOperations> = {
  "/api/health": {
    get: {
      tag: "System",
      summary: "Liveness, database and auth configuration",
      success: { schema: envelope(S("Health")), description: "Healthy, or degraded with the failing check." },
      errors: [503],
    },
  },
  "/api/categories": {
    get: {
      tag: "Catalogue",
      summary: "Category list and tree, with active product counts",
      success: {
        schema: envelope({
          type: "object",
          properties: { items: list(S("CategoryNode")), tree: list(S("CategoryNode")) },
        }),
      },
    },
  },
  "/api/products": {
    get: {
      tag: "Catalogue",
      summary: "Search and browse active products",
      params: {
        ...pageParams,
        category: { in: "query", schema: { type: "string" }, description: "Category slug." },
        q: { in: "query", schema: { type: "string" }, description: "Matches title and description." },
        minPriceCents: { in: "query", schema: { type: "integer", minimum: 0 } },
        maxPriceCents: { in: "query", schema: { type: "integer", minimum: 0 } },
        inStock: { in: "query", schema: { type: "string", enum: ["true", "false"] } },
        sort: {
          in: "query",
          schema: {
            type: "string",
            enum: ["newest", "price_asc", "price_desc", "title_asc", "title_desc"],
            default: "newest",
          },
        },
      },
      success: { schema: envelope(list(S("ProductSummary")), true) },
    },
  },
  "/api/products/{slug}": {
    get: {
      tag: "Catalogue",
      summary: "One active product with images, variants and rating",
      params: { slug: { in: "path", schema: { type: "string" } } },
      success: { schema: envelope(S("ProductDetail")) },
    },
  },
  "/api/products/{slug}/reviews": {
    get: {
      tag: "Reviews",
      summary: "Approved reviews for a product",
      params: {
        slug: { in: "path", schema: { type: "string" } },
        ...pageParams,
        sort: { in: "query", schema: { type: "string", enum: ["newest", "highest", "lowest"] } },
      },
      success: { schema: envelope(list(S("Review")), true) },
    },
    post: {
      tag: "Reviews",
      summary: "Review a product (one per customer)",
      auth: "user",
      params: { slug: { in: "path", schema: { type: "string" } } },
      body: S("ReviewCreateInput"),
      success: { status: 201, schema: envelope(S("Review")), description: "Created, pending moderation." },
    },
  },
  "/api/reviews/{id}": {
    patch: {
      tag: "Reviews",
      summary: "Edit your review (returns it to moderation)",
      auth: "user",
      params: idParam(),
      body: S("ReviewUpdateInput"),
      success: { schema: envelope(S("Review")) },
    },
    delete: {
      tag: "Reviews",
      summary: "Delete your review",
      auth: "user",
      params: idParam(),
      success: { status: 204, description: "Deleted." },
    },
  },
  "/api/auth/register": {
    post: {
      tag: "Auth",
      summary: "Create an account; signs in and merges the guest cart",
      body: S("RegisterInput"),
      success: { status: 201, schema: envelope({ type: "object", properties: { user: S("User") } }) },
    },
  },
  "/api/auth/login": {
    post: {
      tag: "Auth",
      summary: "Sign in; merges the guest cart",
      body: S("LoginInput"),
      success: { schema: envelope({ type: "object", properties: { user: S("User") } }) },
      errors: [401],
    },
  },
  "/api/auth/refresh": {
    post: {
      tag: "Auth",
      summary: "Rotate the refresh token and issue a new access token",
      description:
        "Reads the refresh cookie only. Replaying an already-rotated token revokes every session in that login chain.",
      success: { schema: envelope({ type: "object", properties: { user: S("User") } }) },
      errors: [401],
    },
  },
  "/api/auth/logout": {
    post: {
      tag: "Auth",
      summary: "Revoke this session and clear both cookies",
      success: { status: 204, description: "Signed out." },
    },
  },
  "/api/auth/me": {
    get: {
      tag: "Auth",
      summary: "The signed-in account",
      auth: "user",
      success: { schema: envelope({ type: "object", properties: { user: S("User") } }) },
    },
  },
  "/api/auth/password": {
    patch: {
      tag: "Auth",
      summary: "Change the password (revokes every other session)",
      auth: "user",
      body: S("ChangePasswordInput"),
      success: {
        schema: envelope({ type: "object", properties: { revokedSessions: { type: "integer" } } }),
      },
    },
  },
  "/api/auth/sessions": {
    get: {
      tag: "Auth",
      summary: "List active sessions",
      auth: "user",
      success: { schema: envelope(list(S("Session"))) },
    },
  },
  "/api/auth/sessions/{id}": {
    delete: {
      tag: "Auth",
      summary: "Revoke one of your sessions",
      auth: "user",
      params: idParam(),
      success: { status: 204, description: "Revoked." },
    },
  },
  "/api/cart": {
    get: {
      tag: "Cart",
      summary: "The current cart (empty when nothing has been added)",
      success: { schema: envelope(S("Cart")) },
    },
  },
  "/api/cart/items": {
    post: {
      tag: "Cart",
      summary: "Add a variant; sets the guest-cart cookie for anonymous visitors",
      description: "Quantities are capped at 9 per line and validated against stock.",
      body: S("CartItemAddInput"),
      success: { status: 201, schema: envelope(S("Cart")) },
    },
  },
  "/api/cart/items/{variantId}": {
    patch: {
      tag: "Cart",
      summary: "Set a line's quantity",
      params: { variantId: { in: "path", schema: { type: "string", format: "uuid" } } },
      body: S("CartItemUpdateInput"),
      success: { schema: envelope(S("Cart")) },
    },
    delete: {
      tag: "Cart",
      summary: "Remove a line",
      params: { variantId: { in: "path", schema: { type: "string", format: "uuid" } } },
      success: { schema: envelope(S("Cart")) },
    },
  },
  "/api/addresses": {
    get: {
      tag: "Addresses",
      summary: "Your saved addresses",
      auth: "user",
      success: { schema: envelope(list(S("Address"))) },
    },
    post: {
      tag: "Addresses",
      summary: "Save an address",
      auth: "user",
      body: S("AddressCreateInput"),
      success: { status: 201, schema: envelope(S("Address")) },
    },
  },
  "/api/addresses/{id}": {
    patch: {
      tag: "Addresses",
      summary: "Update an address",
      auth: "user",
      params: idParam(),
      body: S("AddressCreateInput"),
      success: { schema: envelope(S("Address")) },
    },
    delete: {
      tag: "Addresses",
      summary: "Delete an address",
      auth: "user",
      params: idParam(),
      success: { status: 204, description: "Deleted." },
    },
  },
  "/api/wishlist": {
    get: {
      tag: "Wishlist",
      summary: "Pieces on your wishlist",
      auth: "user",
      success: { schema: envelope(list(S("ProductSummary"))) },
    },
    post: {
      tag: "Wishlist",
      summary: "Add a piece (idempotent)",
      auth: "user",
      body: S("WishlistAddInput"),
      success: { schema: envelope(list(S("ProductSummary"))) },
    },
  },
  "/api/wishlist/{productId}": {
    delete: {
      tag: "Wishlist",
      summary: "Remove a piece",
      auth: "user",
      params: { productId: { in: "path", schema: { type: "string", format: "uuid" } } },
      success: { status: 204, description: "Removed." },
    },
  },
  "/api/orders": {
    get: {
      tag: "Orders",
      summary: "Your orders",
      auth: "user",
      params: {
        ...pageParams,
        status: {
          in: "query",
          schema: {
            type: "string",
            enum: ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"],
          },
        },
      },
      success: { schema: envelope(list(S("OrderSummary")), true) },
    },
    post: {
      tag: "Orders",
      summary: "Place an order from the cart",
      description:
        "One transaction: claims the cart, re-checks stock, decrements it, writes the order snapshot and the inventory movements. Guests may order with just an email.",
      body: S("CheckoutInput"),
      success: { status: 201, schema: envelope(S("Order")) },
      errors: [409],
    },
  },
  "/api/orders/{id}": {
    get: {
      tag: "Orders",
      summary: "One of your orders",
      auth: "user",
      params: idParam(),
      success: { schema: envelope(S("Order")) },
    },
  },
  "/api/orders/{id}/cancel": {
    post: {
      tag: "Orders",
      summary: "Cancel a pending order and restock it",
      auth: "user",
      params: idParam(),
      success: { schema: envelope(S("Order")) },
      errors: [409],
    },
  },
  "/api/admin/products": {
    get: {
      tag: "Admin · Catalogue",
      summary: "All products, any status",
      auth: "admin",
      params: {
        ...pageParams,
        status: { in: "query", schema: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] } },
        category: { in: "query", schema: { type: "string" } },
        q: { in: "query", schema: { type: "string" } },
        sort: {
          in: "query",
          schema: { type: "string", enum: ["newest", "oldest", "title_asc", "price_asc", "price_desc"] },
        },
      },
      success: { schema: envelope(list(S("ProductDetail")), true) },
    },
    post: {
      tag: "Admin · Catalogue",
      summary: "Create a product with its variants and opening stock",
      auth: "admin",
      body: S("ProductCreateInput"),
      success: { status: 201, schema: envelope(S("ProductDetail")) },
    },
  },
  "/api/admin/products/{id}": {
    get: {
      tag: "Admin · Catalogue",
      summary: "One product, including inactive variants",
      auth: "admin",
      params: idParam(),
      success: { schema: envelope(S("ProductDetail")) },
    },
    patch: {
      tag: "Admin · Catalogue",
      summary: "Update a product; `images` replaces the whole set",
      auth: "admin",
      params: idParam(),
      body: S("ProductUpdateInput"),
      success: { schema: envelope(S("ProductDetail")) },
    },
    delete: {
      tag: "Admin · Catalogue",
      summary: "Delete a product",
      description: "Refused with 409 while variants sit in a cart or an order line.",
      auth: "admin",
      params: idParam(),
      success: { status: 204, description: "Deleted." },
      errors: [409],
    },
  },
  "/api/admin/products/{id}/variants": {
    post: {
      tag: "Admin · Catalogue",
      summary: "Add a variant",
      auth: "admin",
      params: idParam(),
      body: S("VariantCreateInput"),
      success: { status: 201, schema: envelope(S("Variant")) },
    },
  },
  "/api/admin/variants/{id}": {
    patch: {
      tag: "Admin · Catalogue",
      summary: "Update a variant (stock excluded)",
      auth: "admin",
      params: idParam(),
      body: S("VariantUpdateInput"),
      success: { schema: envelope(S("Variant")) },
    },
    delete: {
      tag: "Admin · Catalogue",
      summary: "Delete a variant",
      auth: "admin",
      params: idParam(),
      success: { status: 204, description: "Deleted." },
      errors: [409],
    },
  },
  "/api/admin/variants/{id}/inventory": {
    post: {
      tag: "Admin · Catalogue",
      summary: "Adjust stock, recording an inventory movement",
      auth: "admin",
      params: idParam(),
      body: S("InventoryAdjustInput"),
      success: {
        schema: envelope({
          type: "object",
          properties: {
            variantId: { type: "string", format: "uuid" },
            stockQuantity: { type: "integer" },
            movementId: { type: "string" },
          },
        }),
      },
      errors: [409],
    },
  },
  "/api/admin/categories": {
    post: {
      tag: "Admin · Catalogue",
      summary: "Create a category",
      auth: "admin",
      body: S("CategoryCreateInput"),
      success: { status: 201, schema: envelope(S("CategoryRef")) },
    },
  },
  "/api/admin/categories/{id}": {
    patch: {
      tag: "Admin · Catalogue",
      summary: "Update a category (cycles are rejected)",
      auth: "admin",
      params: idParam(),
      body: S("CategoryUpdateInput"),
      success: { schema: envelope(S("CategoryRef")) },
    },
    delete: {
      tag: "Admin · Catalogue",
      summary: "Delete a category; children and products are detached",
      auth: "admin",
      params: idParam(),
      success: { status: 204, description: "Deleted." },
    },
  },
  "/api/admin/reviews": {
    get: {
      tag: "Admin · Reviews",
      summary: "Reviews by status",
      auth: "admin",
      params: {
        ...pageParams,
        status: { in: "query", schema: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] } },
        productId: { in: "query", schema: { type: "string", format: "uuid" } },
      },
      success: { schema: envelope(list(S("Review")), true) },
    },
  },
  "/api/admin/reviews/{id}": {
    patch: {
      tag: "Admin · Reviews",
      summary: "Approve or reject a review",
      auth: "admin",
      params: idParam(),
      body: {
        type: "object",
        required: ["status"],
        properties: { status: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] } },
      },
      success: { schema: envelope(S("Review")) },
    },
  },
  "/api/admin/orders": {
    get: {
      tag: "Admin · Orders",
      summary: "All orders, filterable by status and search text",
      auth: "admin",
      params: {
        ...pageParams,
        status: {
          in: "query",
          schema: {
            type: "string",
            enum: ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"],
          },
        },
        q: { in: "query", schema: { type: "string" }, description: "Order number or email." },
      },
      success: { schema: envelope(list(S("OrderSummary")), true) },
    },
  },
  "/api/admin/orders/{id}": {
    get: {
      tag: "Admin · Orders",
      summary: "Any order, with payments and shipments",
      auth: "admin",
      params: idParam(),
      success: { schema: envelope(S("Order")) },
    },
    patch: {
      tag: "Admin · Orders",
      summary: "Move an order through its status transitions",
      description:
        "Allowed moves: PENDING→PAID|CANCELLED, PAID→PROCESSING|REFUNDED, PROCESSING→SHIPPED|REFUNDED, SHIPPED→DELIVERED, DELIVERED→REFUNDED. CANCELLED restocks.",
      auth: "admin",
      params: idParam(),
      body: S("OrderStatusInput"),
      success: { schema: envelope(S("Order")) },
      errors: [409],
    },
  },
  "/api/admin/orders/{id}/shipments": {
    post: {
      tag: "Admin · Orders",
      summary: "Record a shipment",
      auth: "admin",
      params: idParam(),
      body: S("ShipmentCreateInput"),
      success: { status: 201, schema: envelope(S("Order")) },
    },
  },
  "/api/admin/shipments/{id}": {
    patch: {
      tag: "Admin · Orders",
      summary: "Update a shipment's status or tracking",
      auth: "admin",
      params: idParam(),
      body: S("ShipmentUpdateInput"),
      success: { schema: envelope(S("Order")) },
    },
  },
  "/api/admin/coupons": {
    get: {
      tag: "Admin · Coupons",
      summary: "Coupons, newest first",
      auth: "admin",
      params: pageParams,
      success: { schema: envelope(list(S("Coupon")), true) },
    },
    post: {
      tag: "Admin · Coupons",
      summary: "Create a coupon",
      auth: "admin",
      body: S("CouponCreateInput"),
      success: { status: 201, schema: envelope(S("Coupon")) },
    },
  },
  "/api/admin/coupons/{id}": {
    patch: {
      tag: "Admin · Coupons",
      summary: "Deactivate or amend a coupon",
      auth: "admin",
      params: idParam(),
      body: S("CouponUpdateInput"),
      success: { schema: envelope(S("Coupon")) },
    },
  },
};

function toOperation(spec: OperationSpec): JsonSchema {
  const parameters = Object.entries(spec.params ?? {}).map(([name, param]) => ({
    name,
    in: param.in,
    required: param.in === "path" ? true : param.required === true,
    schema: param.schema,
    ...(param.description ? { description: param.description } : {}),
  }));

  const errorStatuses = new Set<number>(spec.errors ?? []);
  errorStatuses.add(400);
  errorStatuses.add(422);
  errorStatuses.add(429);
  errorStatuses.add(500);
  if (spec.auth) errorStatuses.add(401);
  if (spec.auth === "admin") errorStatuses.add(403);

  const responses: Record<string, JsonSchema> = {};
  const successStatus = spec.success?.status ?? 200;
  responses[String(successStatus)] = {
    description: spec.success?.description ?? "Success.",
    ...(spec.success?.schema ? { content: content(spec.success.schema) } : {}),
  };

  for (const status of [...errorStatuses].sort((a, b) => a - b)) {
    responses[String(status)] = {
      description: ERROR_DESCRIPTIONS[status] ?? "Error.",
      content: content(S("Error")),
    };
  }

  return {
    tags: [spec.tag],
    summary: spec.summary,
    ...(spec.description ? { description: spec.description } : {}),
    ...(parameters.length > 0 ? { parameters } : {}),
    ...(spec.body ? { requestBody: { required: true, content: content(spec.body) } } : {}),
    responses,
    security: spec.auth ? [{ cookieAuth: [] }] : [],
  };
}

function buildPaths(): Record<string, Record<string, JsonSchema>> {
  const paths: Record<string, Record<string, JsonSchema>> = {};

  for (const [path, operations] of Object.entries(PATHS)) {
    const item: Record<string, JsonSchema> = {};
    for (const [method, spec] of Object.entries(operations)) {
      if (spec) item[method] = toOperation(spec);
    }
    paths[path] = item;
  }

  return paths;
}

export function openApiDocument(): JsonSchema {
  return {
    openapi: "3.1.0",
    info: {
      title: "Vesper Store API",
      version: "1.0.0",
      description: [
        "REST API for the Vesper storefront, generated around the existing PostgreSQL schema.",
        "",
        "Authentication uses two HttpOnly cookies set by the auth endpoints: a short-lived",
        "access token (`vs_at`) and a rotating refresh token (`vs_rt`, scoped to /api/auth).",
        "Tokens are never returned in a response body.",
        "",
        "Every success is `{ \"data\": ... }`, with `meta` on paginated collections. Every failure",
        "is `{ \"error\": { \"code\", \"message\", \"details\" }, \"requestId\" }`.",
        "",
        "Mutating endpoints require `Content-Type: application/json`.",
        "Money is always integer minor units (cents).",
      ].join("\n"),
    },
    servers: [{ url: "/", description: "This deployment" }],
    tags: [
      { name: "System" },
      { name: "Catalogue" },
      { name: "Reviews" },
      { name: "Auth" },
      { name: "Cart" },
      { name: "Addresses" },
      { name: "Wishlist" },
      { name: "Orders" },
      { name: "Admin · Catalogue" },
      { name: "Admin · Reviews" },
      { name: "Admin · Orders" },
      { name: "Admin · Coupons" },
    ],
    paths: buildPaths(),
    components: {
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "vs_at",
          description: "Access token cookie set by /api/auth/login or /api/auth/register.",
        },
      },
      schemas,
    },
  };
}
