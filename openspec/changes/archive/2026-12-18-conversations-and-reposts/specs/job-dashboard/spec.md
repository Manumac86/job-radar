## ADDED Requirements

### Requirement: Conversations in metrics
The Metrics page SHALL show conversations with a human per week for the selected period, with its trend against the previous period, and the funnel by market SHALL count, per market, the applications that got a reply and the applications that reached a conversation. One conversation linked to several applications SHALL count once as a conversation and once for each of its applications in the funnel. The weekly plan SHALL show this week's conversations, without a target.

#### Scenario: One call, four applications
- **WHEN** one recruiter call is linked to four applications in Spain within the period
- **THEN** conversations count 1, and the Spain row of the funnel shows 4 applications that reached a conversation

#### Scenario: Weekly plan
- **WHEN** two conversations were logged this week
- **THEN** the weekly plan shows "Conversations 2" with no target
