import { Link, NavLink, useNavigate } from "react-router-dom";
import { useDeviceIdentity } from "@/hooks/useDeviceIdentity";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, ScanLine, Settings, User as UserIcon } from "lucide-react";
import { useEffect } from "react";

const TABS: { to: string; label: string }[] = [
  { to: "/feed", label: "Feed" },
  { to: "/leaderboard", label: "Leaderboard" },
  { to: "/scan", label: "Scan" },
  { to: "/import", label: "Import" },
];

export const AppNav = () => {
  const { userId, username, signOut } = useDeviceIdentity();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 bg-ink/95 backdrop-blur border-b-2 border-primary text-background">
      <div className="mx-auto max-w-7xl flex items-center justify-between px-5 h-14">
        <Link to="/" className="display text-xl tracking-tight text-background hover:text-primary transition">
          CAN GANG.
        </Link>
        <nav className="hidden md:flex items-center gap-1">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                `mono text-[10px] uppercase tracking-[0.3em] px-3 py-2 border-b-2 transition ${
                  isActive ? "border-primary text-background" : "border-transparent text-background/60 hover:text-background"
                }`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={() => navigate("/scan")}
            size="sm"
            className="rounded-none bg-primary uppercase font-bold tracking-wider hover:translate-x-[2px] hover:translate-y-[2px] transition"
          >
            <ScanLine className="h-4 w-4 mr-1.5" />
            Log
          </Button>
          {userId ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="h-9 w-9 flex items-center justify-center border-2 border-background/30 hover:border-primary transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <UserIcon className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-none bg-ink text-background border-2 border-primary mono">
                {username && (
                  <DropdownMenuItem onClick={() => navigate(`/u/${username}`)} className="uppercase text-[10px] tracking-[0.2em]">
                    @{username}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => navigate("/settings")} className="uppercase text-[10px] tracking-[0.2em]">
                  <Settings className="h-3 w-3 mr-2" /> Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-background/20" />
                <DropdownMenuItem onClick={async () => { await signOut(); navigate("/"); }} className="uppercase text-[10px] tracking-[0.2em]">
                  <LogOut className="h-3 w-3 mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate("/")}
              className="rounded-none border-2 border-background/40 bg-transparent text-background uppercase font-bold tracking-wider hover:border-primary hover:text-primary"
            >
              Sign up
            </Button>
          )}
        </div>
      </div>
      {/* mobile tabs */}
      <nav className="md:hidden flex border-t border-background/10">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              `flex-1 text-center mono text-[10px] uppercase tracking-[0.25em] py-2 border-b-2 transition ${
                isActive ? "border-primary text-background" : "border-transparent text-background/60"
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
};