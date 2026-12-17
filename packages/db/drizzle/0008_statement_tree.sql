-- Keep the original ID, dates and existing children on the label. Each distinct
-- description becomes its own editable child, including in hidden repositories.
CREATE TEMP TABLE statement_children AS
SELECT id AS parent, lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
  substr(hex(randomblob(2)), 2) || '-8' || substr(hex(randomblob(2)), 2) || '-' ||
  hex(randomblob(6))) AS child
FROM profile_statements
WHERE title IS NOT NULL AND text <> '' AND text <> title;
--> statement-breakpoint
INSERT INTO profile_statements (id, parent_id, section_id, group_id, position, revision, text, manual)
SELECT c.child, s.id, s.section_id, s.group_id, s.position, s.revision, s.text, s.manual
FROM profile_statements s JOIN statement_children c ON c.parent = s.id;
--> statement-breakpoint
-- Pending interview edits used to replace the description, never the label.
UPDATE interview_suggestions
SET "change" = json_set("change", '$.id', c.child)
FROM statement_children c
WHERE json_extract("change", '$.action') = 'edit' AND json_extract("change", '$.id') = c.parent;
--> statement-breakpoint
DROP TABLE statement_children;
--> statement-breakpoint
UPDATE profile_statements SET text = title WHERE title IS NOT NULL;
--> statement-breakpoint
ALTER TABLE `profile_statements` RENAME COLUMN "text" TO "statement";--> statement-breakpoint
ALTER TABLE `profile_statements` DROP COLUMN `title`;