IF SCHEMA_ID(N'sacp') IS NULL EXEC(N'CREATE SCHEMA sacp');
GO

IF OBJECT_ID(N'sacp.authorizations', N'U') IS NULL
BEGIN
  CREATE TABLE sacp.authorizations (
    id uniqueidentifier NOT NULL
      CONSTRAINT PK_authorizations PRIMARY KEY DEFAULT NEWSEQUENTIALID(),
    order_number nvarchar(80) NOT NULL,
    item_sequence nvarchar(40) NOT NULL,
    customer_code nvarchar(80) NOT NULL,
    customer_name nvarchar(250) NOT NULL,
    representative_code nvarchar(80) NOT NULL,
    representative_name nvarchar(250) NOT NULL,
    order_date date NOT NULL,
    order_total decimal(18,2) NOT NULL,
    material_code nvarchar(80) NOT NULL,
    material_description nvarchar(500) NOT NULL,
    specification nvarchar(80) NULL,
    quantity decimal(18,4) NOT NULL,
    unit_price decimal(18,4) NOT NULL,
    item_total decimal(18,2) NOT NULL,
    authorized_percentage decimal(5,2) NOT NULL,
    responsible_user_id nvarchar(100) NOT NULL,
    responsible_name nvarchar(200) NOT NULL,
    created_at datetime2(3) NOT NULL
      CONSTRAINT DF_authorizations_created_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_authorizations_order_item UNIQUE (order_number, item_sequence),
    CONSTRAINT CK_authorizations_percentage
      CHECK (authorized_percentage >= 0 AND authorized_percentage <= 100)
  );
END;
GO

IF NOT EXISTS (
  SELECT 1 FROM sys.indexes
  WHERE name = N'IX_authorizations_representative_date'
    AND object_id = OBJECT_ID(N'sacp.authorizations')
)
  CREATE INDEX IX_authorizations_representative_date
    ON sacp.authorizations(representative_code, order_date);
GO
