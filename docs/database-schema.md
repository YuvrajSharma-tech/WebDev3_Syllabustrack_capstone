# Database schema and ER diagram

MongoDB collections (Mongoose models): **User, Subject, Topic, Progress**.
Units are *embedded* inside `Subject`; each `Topic` points to one unit by its `_id`.

```mermaid
erDiagram
    USER ||--o{ SUBJECT : "teaches (teacher)"
    USER ||--o{ SUBJECT : "creates (createdBy, HOD)"
    SUBJECT ||--|{ UNIT : "embeds"
    SUBJECT ||--o{ TOPIC : "has"
    UNIT ||--o{ TOPIC : "groups"
    USER ||--o{ TOPIC : "marks covered (coveredBy)"
    USER ||--o{ PROGRESS : "student ticks revised"
    TOPIC ||--o{ PROGRESS : "is revised in"
    SUBJECT ||--o{ PROGRESS : "groups"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string password "bcrypt hash, select:false"
        string role "student | teacher | hod"
        string department
        number semester "students only"
        string[] refreshTokens "SHA-256 hashes, select:false"
    }
    SUBJECT {
        ObjectId _id PK
        string code UK "uppercase"
        string name
        string department
        number semester
        ObjectId teacher FK
        ObjectId createdBy FK
    }
    UNIT {
        ObjectId _id PK "embedded in SUBJECT.units"
        string title
        number order
    }
    TOPIC {
        ObjectId _id PK
        ObjectId subject FK
        ObjectId unit "_id of an embedded unit"
        string title
        date plannedDate "set by HOD"
        date coveredOn "actual date, set by teacher (null = not covered)"
        ObjectId coveredBy FK
    }
    PROGRESS {
        ObjectId _id PK
        ObjectId student FK
        ObjectId topic FK
        ObjectId subject FK
        boolean revised
        date revisedAt
    }
```

## Relationships

| Relationship | How it is stored |
| --- | --- |
| Subject -> teacher | `Subject.teacher` references `User` (role teacher) |
| Subject -> created by | `Subject.createdBy` references `User` (role hod) |
| Subject -> units | embedded array `Subject.units[]` |
| Topic -> subject / unit | `Topic.subject` references `Subject`, `Topic.unit` holds the embedded unit's `_id` |
| Progress -> student / topic / subject | three references, one document per (student, topic) |

## Indexes

| Collection | Index | Why |
| --- | --- | --- |
| User | `email` unique | one account per email, fast login |
| Subject | `code` unique | subject codes cannot repeat |
| Subject | `{ teacher: 1 }` | teacher's "my subjects" list |
| Subject | `{ semester: 1, department: 1 }` | student filters |
| Topic | `{ subject: 1, unit: 1, plannedDate: 1 }` | topic lists and the coverage aggregation |
| Topic | `{ subject: 1, coveredOn: 1 }` | covered / not covered lookups |
| Progress | `{ student: 1, topic: 1 }` **unique** | a student can tick a topic only once |
| Progress | `{ student: 1, subject: 1, revised: 1 }` | revision-progress aggregation |

## Aggregation pipelines

Both live in `backend/controllers/subjectController.js` (`getStatsFor`).

1. **Coverage and behind-schedule (on `Topic`)**
   `$match` subjects -> `$addFields` (`isCovered`, `isOverdue`, `isLate`, `isDue`, `overdueDays`) -> `$group` by subject
   with `$sum`/`$max`/`$min` to get totals, covered, overdue, late, planned-pace count and the oldest overdue days.
2. **Revision progress (on `Progress`)**
   `$match` the student and `revised: true` -> `$group` by subject with `$sum`.

### "Behind schedule" rule (the unique twist)

A topic is **overdue** when its `plannedDate` is before today and it has no `coveredOn` date.
A topic is **late** when `coveredOn` is after `plannedDate`.
A subject is flagged **behind schedule** when it has at least one overdue topic.
The planned-pace marker on each progress bar is `topics with plannedDate <= today / total topics`.
