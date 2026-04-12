import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { createSchedule, getSchedules } from "../lib/api";
import { formatScheduleLabel } from "../lib/mock-schedules";

export default function SchedulesPage() {
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [month, setMonth] = useState(10);
  const [year, setYear] = useState(2025);

  const [schedules, setSchedules] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  async function fetchSchedules() {
    try {
      const data = await getSchedules();

      if (Array.isArray(data)) {
        setSchedules(data);
      } else if (Array.isArray(data.schedules)) {
        setSchedules(data.schedules);
      } else {
        console.error("Unexpected schedules response:", data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchSchedules();
  }, []);

  async function handleCreateSchedule() {
    setIsCreating(true);

    try {
      await createSchedule({
        month,
        year,
        status: "draft",
      });
      await fetchSchedules();
      setShowForm(false);
    } catch (error) {
      console.error(error);
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 text-ink sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="rounded-[2rem] border border-line bg-panel/95 p-6 shadow-frame">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-accent">
                Schedule Context
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Schedules
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/70">
                Open an existing schedule or create a new draft to continue in
                the planner.
              </p>
            </div>

            <Button onClick={() => setShowForm(true)}>
              Create Schedule
            </Button>
          </div>
        </header>

        {showForm && (
          <div className="rounded-xl border border-line bg-panel p-4 shadow-frame flex flex-col gap-3 max-w-sm">
            <div>
              <label className="text-sm">Month</label>
              <input
                type="number"
                min="1"
                max="12"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-full border p-2 rounded"
              />
            </div>

            <div>
              <label className="text-sm">Year</label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full border p-2 rounded"
              />
            </div>

            <div className="flex gap-2">
              <Button onClick={handleCreateSchedule} disabled={isCreating}>
                {isCreating ? "Creating..." : "Submit"}
              </Button>
              <Button variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {isLoading && <p className="text-sm text-ink/60">Loading schedules...</p>}
        {!isLoading && schedules.length === 0 && (
          <p className="text-sm text-ink/60">No schedules yet.</p>
        )}

        <section className="grid gap-4">
          {schedules.map((schedule) => (
            <article
              key={schedule.id}
              className="flex flex-col gap-4 rounded-[1.75rem] border border-line bg-panel/90 p-5 shadow-frame sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <h2 className="text-xl font-semibold text-ink">
                  {formatScheduleLabel(schedule)}
                </h2>
                <p className="mt-2 inline-flex rounded-full border border-line px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-accent">
                  {schedule.status}
                </p>
              </div>

              <Button
                variant="secondary"
                onClick={() => navigate(`/schedule/${schedule.id}`)}
              >
                Open
              </Button>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
