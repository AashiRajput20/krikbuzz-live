# Load test
k6 2.4.0. One CPU core and 3 GB RAM shared by k6, the API, the simulator and PostgreSQL. No Redis.
Delay is measured from the ball's database timestamp to arrival.

| Clients | Connected | Sequence gaps | Average | p95 | Result |
|---|---|---|---|---|---|
| 50 | 50 | 0 | 353 ms | 378 ms | Pass |
| 500 | 500 | 0 | 77 ms | 101 ms | Pass |
| 5,000 | 5,000 | 0 | 8.4 s | 21.3 s | Fail |
| 10,000 | Not run | | | | Not enough memory |

## Likely bottlenecks (not yet profiled)
- One CPU core shared by everything.
- One Node process sends every message to every client in turn.
- Each message repeats the full ball record.

## Next steps
Run k6 on a separate machine, profile the server, shrink messages, then add instances.
100,000 concurrent fans is not demonstrated. Costs have not been estimated; they depend on
connection time, data sent, database compute and Redis commands.