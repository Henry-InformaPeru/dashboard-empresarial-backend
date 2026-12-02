import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ schema: 'seguridad', name: 'Usuarios' })
export class UsuarioOrmEntity {
  @PrimaryGeneratedColumn('increment', {
    name: 'id_usuario',
    type: 'int',
  })
  id!: number;

  @Column({ name: 'id_empresa', type: 'int', nullable: true })
  empresaId!: number | null;

  @Column({ name: 'id_rol', type: 'int', nullable: true })
  rolId!: number | null;

  @Column({ name: 'username', type: 'varchar', length: 150 })
  username!: string;

  @Column({
    name: 'email',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  email!: string | null;

  @Column({
    name: 'nombre_completo',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  nombreCompleto!: string | null;

  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    select: false,
  })
  passwordHash!: string;

  @Column({
    name: 'estado',
    type: 'varchar',
    length: 20,
    default: 'ACTIVO',
  })
  estado!: string;

  @Column({
    name: 'fecha_creacion',
    type: 'timestamptz',
    default: () => 'now()',
  })
  fechaCreacion!: Date;

  @Column({ name: 'token_version', type: 'int', default: 0 })
  tokenVersion!: number;

  @Column({ name: 'intentos_fallidos', type: 'int', default: 0 })
  intentosFallidos!: number;

  @Column({ name: 'bloqueado_hasta', type: 'timestamptz', nullable: true })
  bloqueadoHasta!: Date | null;

  @Column({ name: 'mfa_habilitado', type: 'boolean', default: false })
  mfaHabilitado!: boolean;

  @Column({ name: 'mfa_obligatorio', type: 'boolean', default: false })
  mfaObligatorio!: boolean;

  @Column({
    name: 'mfa_secreto_cifrado',
    type: 'varchar',
    length: 512,
    nullable: true,
    select: false,
  })
  mfaSecretoCifrado!: string | null;
}
