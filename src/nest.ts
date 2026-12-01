import {
  type CanActivate,
  type DynamicModule,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Module,
  SetMetadata,
  UnauthorizedException,
} from "@nestjs/common";
import { APP_GUARD, Reflector } from "@nestjs/core";
import type { Access, Permission, ResourceMap, SubjectLike } from "./index";

/** Injection token of the `Access` instance. */
export const GRANTLY_ACCESS = Symbol.for("grantly:access");
/** Injection token of the module options. */
export const GRANTLY_OPTIONS = Symbol.for("grantly:options");

const ROLES_KEY = "grantly:roles";
const CAN_KEY = "grantly:can";

export interface CanOptions {
  /** Resource the permission applies to (ownership rules). May be async (e.g. DB lookup). */
  resource?: (request: any, context: ExecutionContext) => unknown | Promise<unknown>;
  /** Organisation for multi-tenant checks, e.g. `(req) => req.params.orgId`. */
  tenant?: (request: any, context: ExecutionContext) => string | undefined;
}

interface CanRequirement extends CanOptions {
  permission: string;
}

export interface GrantlyModuleOptions {
  access: Access<any, any, any, any>;
  /** Who is acting. Default: `request.user`. */
  subject?: (request: any) => SubjectLike | undefined | null;
  /** Default tenant resolver, used when a decorator does not set its own. */
  tenant?: (request: any, context: ExecutionContext) => string | undefined;
  /** Register `AccessGuard` globally (default `true`). Set `false` to use `@UseGuards(AccessGuard)`. */
  global?: boolean;
}

/** Require one of the given roles (directly or through inheritance). Method-level overrides class-level. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/** Require a permission. Method-level overrides class-level. */
export const Can = <R extends ResourceMap = any>(permission: Permission<R> | (string & {}), options: CanOptions = {}) =>
  SetMetadata(CAN_KEY, { permission, ...options } satisfies CanRequirement);

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(GRANTLY_OPTIONS) private readonly options: GrantlyModuleOptions,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const roles = this.reflector.getAllAndOverride<string[] | undefined>(ROLES_KEY, targets);
    const can = this.reflector.getAllAndOverride<CanRequirement | undefined>(CAN_KEY, targets);
    if (!roles && !can) return true;

    const { access, subject: getSubject, tenant: defaultTenant } = this.options;
    const request = context.switchToHttp().getRequest();
    const subject = getSubject ? getSubject(request) : request.user;
    if (!subject) throw new UnauthorizedException();

    if (roles) {
      const tenant = defaultTenant?.(request, context);
      const o = tenant === undefined ? undefined : { tenant };
      if (!roles.some((r) => access.hasRole(subject, r, o))) throw new ForbiddenException();
    }
    if (can) {
      const resource = can.resource ? await can.resource(request, context) : undefined;
      const tenant = (can.tenant ?? defaultTenant)?.(request, context);
      if (!access.can(subject, can.permission as never, resource as never, tenant === undefined ? undefined : { tenant })) {
        throw new ForbiddenException();
      }
    }
    return true;
  }
}

@Module({})
export class GrantlyModule {
  static forRoot(options: GrantlyModuleOptions): DynamicModule {
    const providers: DynamicModule["providers"] = [
      { provide: GRANTLY_ACCESS, useValue: options.access },
      { provide: GRANTLY_OPTIONS, useValue: options },
      AccessGuard,
    ];
    if (options.global !== false) providers.push({ provide: APP_GUARD, useClass: AccessGuard });
    return {
      module: GrantlyModule,
      global: true,
      providers,
      exports: [GRANTLY_ACCESS, GRANTLY_OPTIONS, AccessGuard],
    };
  }
}
