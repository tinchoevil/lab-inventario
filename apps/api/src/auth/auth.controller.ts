import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { LoginDto, RegisterDto } from './dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { AuthUser } from './jwt.strategy.js';

// Límite más estricto que el global para frenar fuerza bruta y registros masivos.
const ESTRICTO = { default: { limit: 10, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Throttle(ESTRICTO)
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Throttle(ESTRICTO)
  @HttpCode(200)
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Throttle(ESTRICTO)
  @HttpCode(200)
  @Post('demo')
  demo() {
    return this.auth.entrarDemo();
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Req() req: { user: AuthUser }) {
    return this.auth.perfil(req.user.id);
  }
}
