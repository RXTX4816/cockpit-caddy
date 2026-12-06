import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { GlobalTlsFields, globalTlsFromValues, globalTlsIssuerError, globalTlsToValues } from "./GlobalTlsFields";
import { GlobalAdminFields, globalAdminFromValues, globalAdminToValues } from "./GlobalAdminFields";

describe("GlobalTlsFields values (#329)", () => {
  it("maps the options to the form and back", () => {
    const opts = {
      autoHttps: "off", localCerts: true, defaultSni: "example.com", keyType: "p384", ocspStaplingOff: true, defaultBind: ["127.0.0.1", "[::1]"],
      preferredChains: { mode: "any_common_name" as const, names: ["A", "B C"] },
    };
    const back = globalTlsFromValues(globalTlsToValues(opts));
    expect(back).toEqual({ ...opts, certIssuer: undefined, certIssuerBody: undefined });
  });

  it("keeps a cert_issuer it has no field for, with its body", () => {
    const opts = { certIssuer: "zerossl", certIssuerBody: ["email me@example.com"] };
    const values = globalTlsToValues(opts);
    expect(values.issuer).toBe("custom");
    expect(globalTlsFromValues(values)).toMatchObject(opts);
  });

  it("edits an issuer with arguments and a body as typed text (#329)", () => {
    const values = { ...globalTlsToValues({}), issuer: "custom", customIssuer: " zerossl {env.ZEROSSL_API_KEY} ", customIssuerBody: "\n  email me@example.com \n\n" };
    expect(globalTlsIssuerError(values)).toBeNull();
    expect(globalTlsFromValues(values)).toMatchObject({ certIssuer: "zerossl {env.ZEROSSL_API_KEY}", certIssuerBody: ["email me@example.com"] });
    expect(globalTlsFromValues({ ...values, customIssuerBody: " " }).certIssuerBody).toBeUndefined();
  });

  it("rejects an empty issuer, braces in the head and an unbalanced body", () => {
    const v = (customIssuer: string, customIssuerBody = "") => ({ ...globalTlsToValues({}), issuer: "custom", customIssuer, customIssuerBody });
    expect(globalTlsIssuerError(v(" "))).toBe("global_opts.issuer_custom_required");
    expect(globalTlsIssuerError(v("acme {"))).toBe("global_opts.issuer_custom_invalid");
    expect(globalTlsIssuerError(v("acme", "eab {\nkey_id x"))).toBe("global_opts.issuer_body_braces");
    expect(globalTlsIssuerError(v("acme", "}\n{"))).toBe("global_opts.issuer_body_braces");
    expect(globalTlsIssuerError({ ...v(""), issuer: "acme" })).toBeNull();
  });

  it("offers the custom issuer and shows its fields when picked", () => {
    const onChange = vi.fn();
    const { rerender } = render(<GlobalTlsFields value={globalTlsToValues({})} onChange={onChange} />);
    expect(screen.queryByLabelText(/Issuer and arguments/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Certificate issuer"), { target: { value: "custom" } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ issuer: "custom" }));
    rerender(<GlobalTlsFields value={{ ...globalTlsToValues({}), issuer: "custom" }} onChange={onChange} />);
    expect(screen.getByLabelText(/Issuer and arguments/)).toBeTruthy();
    expect(screen.getByLabelText("Issuer options")).toBeTruthy();
  });

  it("reads a plain cert_issuer internal as the internal choice", () => {
    expect(globalTlsToValues({ certIssuer: "internal" }).issuer).toBe("internal");
    expect(globalTlsFromValues(globalTlsToValues({ certIssuer: "internal" })).certIssuer).toBe("internal");
  });

  it("writes nothing for an empty form", () => {
    expect(Object.values(globalTlsFromValues(globalTlsToValues({}))).every(v => v === undefined)).toBe(true);
  });

  it("changes the key type from the select", () => {
    const onChange = vi.fn();
    render(<GlobalTlsFields value={globalTlsToValues({})} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Key type"), { target: { value: "p256" } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ keyType: "p256" }));
  });
});

describe("GlobalAdminFields values (#330)", () => {
  it("maps the admin option to the form and back", () => {
    const opts = { adminAddress: "localhost:2019", adminOrigins: ["a.example", "b.example"], adminEnforceOrigin: true };
    expect(globalAdminFromValues(globalAdminToValues(opts))).toEqual(opts);
  });

  it("keeps an admin off read from the file, and offers no switch for it", () => {
    expect(globalAdminFromValues({ off: true, address: "localhost:2019", origins: "x", enforceOrigin: true })).toEqual({ adminOff: true });
  });

  it("disables the other fields while the admin endpoint is off", () => {
    render(<GlobalAdminFields value={globalAdminToValues({ adminOff: true })} onChange={() => {}} />);
    expect(screen.getByLabelText("Admin address")).toHaveProperty("disabled", true);
    expect(screen.queryByRole("checkbox", { name: /off/i })).toBeNull();
    expect(screen.getByText(/turns the admin endpoint off/)).toBeTruthy();
  });

  it("is read-only with a note when Caddy isn't the local service", () => {
    render(<GlobalAdminFields value={globalAdminToValues({ adminAddress: "localhost:2019" })} onChange={() => {}} isReadOnly />);
    expect(screen.getByLabelText("Admin address")).toHaveProperty("disabled", true);
    expect(screen.getByLabelText("Allowed origins")).toHaveProperty("disabled", true);
    expect(screen.getByText(/doesn't own its Caddyfile/)).toBeTruthy();
  });
});

describe("GlobalAdminFields connection link (#379)", () => {
  it("shows where the plugin connects and opens the connection dialog", () => {
    const open = vi.fn();
    render(<GlobalAdminFields value={globalAdminToValues({})} onChange={() => {}} isReadOnly onChangeConnection={open} />);
    expect(screen.getByText(/127\.0\.0\.1:2019/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /change|global_opts\.admin_connects_change/i }));
    expect(open).toHaveBeenCalledOnce();
  });
});
