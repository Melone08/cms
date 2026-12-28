//! Indexed and shared keys.

use serde_json::Value;

use super::FieldKey;
use crate::schema::description::{FieldDef, FieldKind};
use crate::schema::{Fields, SchemaDescription};

impl SchemaDescription {
    /// The `#[indexed]` fields of a content type with their keys, depth-first in the
    /// description's order, through embedded structs only. Empty for an unknown content type.
    #[must_use]
    pub fn indexed_keys(&self, content_type: &str) -> Vec<FieldKey<'_>> {
        self.keys(content_type, |field| field.indexed)
    }

    /// The `#[shared]` fields of a content type with their keys, in the same order as
    /// [`indexed_keys`](Self::indexed_keys). Empty for an unknown content type.
    #[must_use]
    pub fn shared_keys(&self, content_type: &str) -> Vec<FieldKey<'_>> {
        self.keys(content_type, |field| field.shared)
    }

    /// The value at a key (`seo.no_index`) in a document, its read form or a stored document;
    /// `None` when a part of the path is missing.
    #[must_use]
    pub fn value_at<'a>(&self, document: &'a Fields, key: &str) -> Option<&'a Value> {
        let mut segments = key.split('.');
        let mut value = document.get(segments.next()?)?;
        for segment in segments {
            value = value.as_object()?.get(segment)?;
        }
        Some(value)
    }

    /// `stored` with the fields of `input` put in, as `apply` reads a patch: inside an embedded
    /// struct a member the input leaves out keeps its stored value, and every other field is
    /// replaced whole. Nothing is checked or normalized.
    pub(crate) fn patched(&self, content_type: &str, stored: &Fields, input: &Fields) -> Fields {
        let fields = self
            .content_type(content_type)
            .map_or(&[][..], |def| def.fields.as_slice());
        self.patch(fields, stored, input)
    }

    fn patch(&self, fields: &[FieldDef], stored: &Fields, input: &Fields) -> Fields {
        let mut patched = stored.clone();
        for (handle, value) in input {
            let group = fields
                .iter()
                .find(|field| field.handle == *handle)
                .and_then(|field| match &field.kind {
                    FieldKind::Struct { group } => Some(self.group_fields(group)),
                    _ => None,
                });
            let value = match (group, stored.get(handle), value) {
                (Some(fields), Some(Value::Object(stored)), Value::Object(input)) => {
                    Value::Object(self.patch(fields, stored, input))
                }
                _ => value.clone(),
            };
            patched.insert(handle.clone(), value);
        }
        patched
    }

    fn keys(&self, content_type: &str, pick: fn(&FieldDef) -> bool) -> Vec<FieldKey<'_>> {
        let mut keys = Vec::new();
        if let Some(def) = self.content_type(content_type) {
            self.collect_keys(&def.fields, None, pick, &mut Vec::new(), &mut keys);
        }
        keys
    }

    /// Depth-first through embedded structs. `groups` holds the field groups on the way down: a
    /// group that embeds itself (possible only in a loaded description) is not entered twice.
    fn collect_keys<'a>(
        &'a self,
        fields: &'a [FieldDef],
        prefix: Option<&str>,
        pick: fn(&FieldDef) -> bool,
        groups: &mut Vec<&'a str>,
        keys: &mut Vec<FieldKey<'a>>,
    ) {
        for field in fields {
            let key = match prefix {
                Some(prefix) => format!("{prefix}.{}", field.handle),
                None => field.handle.clone(),
            };
            if pick(field) {
                keys.push(FieldKey {
                    key: key.clone(),
                    field,
                });
            }
            if let FieldKind::Struct { group } = &field.kind
                && !groups.contains(&group.as_str())
                && let Some(def) = self.group(group)
            {
                groups.push(group);
                self.collect_keys(&def.fields, Some(&key), pick, groups, keys);
                groups.pop();
            }
        }
    }
}

#[cfg(all(test, feature = "testing"))]
mod tests {
    use serde_json::{Value, json};

    use crate::prelude::*;
    use crate::schema::Fields;

    #[derive(ContentType)]
    struct Walk {
        #[field(required)]
        title: String,
        facts: Facts,
        #[shared]
        link: Option<Link>,
    }

    #[derive(FieldGroup)]
    struct Facts {
        #[shared]
        distance: Option<i64>,
        station: String,
    }

    fn fields(value: Value) -> Fields {
        value.as_object().cloned().expect("an object")
    }

    #[test]
    fn a_patch_keeps_what_a_struct_leaves_out_and_replaces_every_other_value() {
        let schema = crate::testing::describe(&crate::testing::registration(|ox| {
            ox.content_type::<Walk>();
        }))
        .expect("a valid schema");
        let stored = fields(json!({
            "title": "Pass", "facts": { "distance": 13, "station": "A" },
            "link": { "type": "url", "url": "https://a.test", "text": "A" },
        }));
        let patched = |input| Value::Object(schema.patched("walk", &stored, &fields(input)));

        assert_eq!(
            patched(json!({ "facts": { "station": "B" } }))["facts"],
            json!({ "distance": 13, "station": "B" })
        );
        assert_eq!(patched(json!({ "facts": null }))["facts"], json!(null));
        let link = json!({ "type": "url", "url": "https://a.test" });
        assert_eq!(patched(json!({ "link": link.clone() }))["link"], link);
    }
}
